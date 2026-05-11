import fs from "node:fs/promises";
import path from "node:path";

import OpenAI from "openai";

type GenerateImageInput = {
  prompt: string;
  sourceImagePath?: string;
  style: string;
  size: string;
  quality: string;
  quantity: number;
  taskId: string;
};

type GeneratedAsset = {
  filePath: string;
  width: number;
  height: number;
};

const GENERATED_DIR = path.join(process.cwd(), "public", "generated");
const OPENAI_REQUEST_TIMEOUT_MS = Number(process.env.OPENAI_REQUEST_TIMEOUT_MS || 180000);

function getImageDimensions(size: string) {
  const [width, height] = size.split("x").map(Number);
  return { width, height };
}

function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  return new OpenAI({
    apiKey,
    baseURL: process.env.OPENAI_BASE_URL || undefined,
    timeout: OPENAI_REQUEST_TIMEOUT_MS,
  });
}

function getOpenAIModel() {
  return process.env.OPENAI_IMAGE_MODEL || "gpt-5.4";
}

function getOpenAIWireApi() {
  return process.env.OPENAI_WIRE_API || "responses";
}

function formatOpenAIError(error: unknown, model: string) {
  if (error instanceof OpenAI.APIError) {
    const status = error.status ?? 500;
    const message = error.message || "上游图片接口返回错误";

    if (status === 401) {
      return `图片接口鉴权失败，请检查 API key 是否可用。模型：${model}`;
    }

    if (status === 403) {
      return `图片请求被上游网关拦截。请检查模型权限、网关风控策略或提示词审核。模型：${model}`;
    }

    if (status === 404) {
      return `上游网关未找到图片模型或接口。请检查模型名和 base URL。模型：${model}`;
    }

    if (status === 429) {
      return `图片接口请求过多或额度不足，请稍后重试。模型：${model}`;
    }

    return `图片接口调用失败（${status}）：${message}`;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "未知图片接口错误";
}

function normalizeOpenAISize(size: string, model: string): "1024x1024" | "1536x1024" | "1024x1536" | "1792x1024" | "1024x1792" {
  const { width, height } = getImageDimensions(size);

  if (model === "dall-e-3") {
    if (width > height) return "1792x1024";
    if (height > width) return "1024x1792";
    return "1024x1024";
  }

  if (size === "1024x1024" || size === "1536x1024" || size === "1024x1536") return size;
  if (width > height) return "1536x1024";
  if (height > width) return "1024x1536";
  return "1024x1024";
}

function getOpenAIImageCount(model: string, quantity: number) {
  if (model === "dall-e-3") return 1;
  return quantity;
}

function getOpenAIQuality(model: string, quality: string): "low" | "medium" | "high" | "auto" | "standard" | "hd" {
  if (model === "dall-e-3") {
    return quality.includes("高") ? "hd" : "standard";
  }

  return mapQualityToOpenAI(quality);
}

function buildPrompt(input: GenerateImageInput) {
  return [
    input.prompt.trim(),
    input.sourceImagePath ? "Use the attached image as visual reference and continue from it." : "",
    input.style ? `Style: ${input.style}` : "",
    input.quality ? `Quality: ${input.quality}` : "",
  ].join("\n");
}

function mapQualityToOpenAI(quality: string) {
  return quality.includes("高") ? "high" : "medium";
}

function getResponsesImageQuality(quality: string) {
  return quality.includes("高") ? "hd" : "medium";
}

async function saveBase64Image(base64Data: string, fileName: string) {
  const absolutePath = path.join(GENERATED_DIR, fileName);
  await fs.writeFile(absolutePath, Buffer.from(base64Data, "base64"));
  return absolutePath;
}

async function getSourceImageDataUrl(sourceImagePath?: string) {
  if (!sourceImagePath) return null;

  const relativePath = sourceImagePath.replace(/^\/+/, "");
  const absolutePath = path.join(process.cwd(), "public", relativePath);
  const image = await fs.readFile(absolutePath);
  const extension = path.extname(absolutePath).toLowerCase();
  const mimeType = extension === ".jpg" || extension === ".jpeg" ? "image/jpeg" : "image/png";

  return `data:${mimeType};base64,${image.toString("base64")}`;
}

async function ensureGeneratedDir() {
  await fs.mkdir(GENERATED_DIR, { recursive: true });
}

function buildMockSvg(input: {
  prompt: string;
  style: string;
  size: string;
  quality: string;
  index: number;
}) {
  const { width, height } = getImageDimensions(input.size);
  const safePrompt = input.prompt.slice(0, 84);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#171513"/>
      <stop offset="55%" stop-color="#645648"/>
      <stop offset="100%" stop-color="#E5DACD"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)" />
  <circle cx="${Math.round(width * 0.76)}" cy="${Math.round(height * 0.18)}" r="${Math.round(width * 0.12)}" fill="rgba(255,255,255,.18)" />
  <text x="72" y="96" fill="#FFF9F0" font-size="28" font-family="Georgia, serif">Flux Image</text>
  <text x="72" y="148" fill="#FFF9F0" font-size="58" font-family="Georgia, serif" font-weight="700">生成结果 ${input.index + 1}</text>
  <text x="72" y="218" fill="#F4E9DA" font-size="26" font-family="Arial, sans-serif">${safePrompt}</text>
  <text x="72" y="${height - 98}" fill="#E5D7C7" font-size="22" font-family="Arial, sans-serif">Style: ${input.style}</text>
  <text x="72" y="${height - 62}" fill="#E5D7C7" font-size="22" font-family="Arial, sans-serif">Quality: ${input.quality} / Size: ${input.size}</text>
</svg>`;
}

async function generateMockImages(input: GenerateImageInput): Promise<GeneratedAsset[]> {
  await ensureGeneratedDir();
  const { width, height } = getImageDimensions(input.size);

  return Promise.all(
    Array.from({ length: input.quantity }, async (_, index) => {
      const fileName = `${input.taskId}-${index + 1}.svg`;
      const absolutePath = path.join(GENERATED_DIR, fileName);
      await fs.writeFile(
        absolutePath,
        buildMockSvg({
          prompt: input.prompt,
          style: input.style,
          size: input.size,
          quality: input.quality,
          index,
        }),
        "utf8",
      );

      return {
        filePath: `/generated/${fileName}`,
        width,
        height,
      };
    }),
  );
}

async function generateOpenAiImages(input: GenerateImageInput): Promise<GeneratedAsset[]> {
  const client = getOpenAIClient();
  if (!client) return generateMockImages(input);

  await ensureGeneratedDir();
  const model = getOpenAIModel();
  const wireApi = getOpenAIWireApi();

  if (wireApi === "responses") {
    try {
      return await generateViaResponsesApi(input, model);
    } catch (error) {
      console.error("image-provider", {
        provider: "openai-compatible-responses",
        baseURL: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
        model,
        taskId: input.taskId,
        error,
      });
      throw new Error(formatOpenAIError(error, model));
    }
  }

  try {
    const response = await client.images.generate({
      model,
      prompt: buildPrompt(input),
      size: normalizeOpenAISize(input.size, model),
      quality: getOpenAIQuality(model, input.quality),
      n: getOpenAIImageCount(model, input.quantity),
    });

    const items = response.data ?? [];
    if (items.length === 0) throw new Error("图片接口未返回结果");

    const { width, height } = getImageDimensions(input.size);
    const results: GeneratedAsset[] = [];

    for (const [index, item] of items.entries()) {
      const base64Data = item.b64_json;
      const remoteUrl = item.url;
      const fileName = `${input.taskId}-${index + 1}.png`;
      const absolutePath = path.join(GENERATED_DIR, fileName);

      if (base64Data) {
        await fs.writeFile(absolutePath, Buffer.from(base64Data, "base64"));
      } else if (remoteUrl) {
        const fileResp = await fetch(remoteUrl);
        if (!fileResp.ok) throw new Error("下载图片结果失败");
        const arrayBuffer = await fileResp.arrayBuffer();
        await fs.writeFile(absolutePath, Buffer.from(arrayBuffer));
      } else {
        throw new Error("图片结果为空");
      }

      results.push({
        filePath: `/generated/${fileName}`,
        width,
        height,
      });
    }

    return results;
  } catch (error) {
    console.error("image-provider", {
      provider: "openai-compatible",
      baseURL: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
      model,
      taskId: input.taskId,
      error,
    });
    throw new Error(formatOpenAIError(error, model));
  }
}

async function generateViaResponsesApi(
  input: GenerateImageInput,
  model: string,
): Promise<GeneratedAsset[]> {
  const baseUrl = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("未配置 OPENAI_API_KEY");
  }

  const { width, height } = getImageDimensions(input.size);
  const results: GeneratedAsset[] = [];
  const count = Math.max(1, input.quantity);
  const sourceImageDataUrl = await getSourceImageDataUrl(input.sourceImagePath);
  const content = sourceImageDataUrl
    ? [
        { type: "input_text", text: buildPrompt(input) },
        { type: "input_image", image_url: sourceImageDataUrl },
      ]
    : buildPrompt(input);

  for (let index = 0; index < count; index += 1) {
    const response = await fetch(`${baseUrl}/responses`, {
      method: "POST",
      signal: AbortSignal.timeout(OPENAI_REQUEST_TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        input: sourceImageDataUrl
          ? [
              {
                role: "user",
                content,
              },
            ]
          : content,
        tools: [
          {
            type: "image_generation",
            quality: getResponsesImageQuality(input.quality),
            size: normalizeOpenAISize(input.size, "dall-e-3"),
          },
        ],
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`图片接口调用失败（${response.status}）：${text}`);
    }

    const payload = (await response.json()) as {
      output?: Array<{ type?: string; result?: string }>;
    };

    const imageCall = payload.output?.find((item) => item.type === "image_generation_call");
    const result = imageCall?.result;
    if (!result) {
      throw new Error("responses 接口未返回图片结果");
    }

    const fileName = `${input.taskId}-${index + 1}.png`;
    await saveBase64Image(result, fileName);
    results.push({
      filePath: `/generated/${fileName}`,
      width,
      height,
    });
  }

  return results;
}

async function generateRemoteImages(input: GenerateImageInput): Promise<GeneratedAsset[]> {
  const endpoint = process.env.IMAGE_API_URL;
  if (!endpoint) return generateMockImages(input);

  await ensureGeneratedDir();
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(process.env.IMAGE_API_KEY
        ? { Authorization: `Bearer ${process.env.IMAGE_API_KEY}` }
        : {}),
    },
    body: JSON.stringify({
      prompt: input.prompt,
      style: input.style,
      size: input.size,
      quality: input.quality,
      quantity: input.quantity,
    }),
  });

  if (!response.ok) throw new Error(`图片接口调用失败: ${response.status}`);

  const payload = (await response.json()) as {
    images?: Array<{ url?: string; base64?: string }>;
    image_urls?: string[];
  };

  const items =
    payload.images?.map((item) => item.url ?? item.base64 ?? "") ??
    payload.image_urls?.map((url) => url) ??
    [];

  if (items.length === 0) throw new Error("图片接口未返回结果");

  const { width, height } = getImageDimensions(input.size);
  const results: GeneratedAsset[] = [];

  for (const [index, item] of items.entries()) {
    const fileName = `${input.taskId}-${index + 1}.png`;
    const absolutePath = path.join(GENERATED_DIR, fileName);

    if (item.startsWith("http")) {
      const fileResp = await fetch(item);
      if (!fileResp.ok) throw new Error("下载远程图片失败");
      const arrayBuffer = await fileResp.arrayBuffer();
      await fs.writeFile(absolutePath, Buffer.from(arrayBuffer));
    } else {
      const base64Data = item.includes(",") ? item.split(",")[1]! : item;
      await fs.writeFile(absolutePath, Buffer.from(base64Data, "base64"));
    }

    results.push({
      filePath: `/generated/${fileName}`,
      width,
      height,
    });
  }

  return results;
}

export async function generateImages(input: GenerateImageInput) {
  if (process.env.OPENAI_API_KEY) {
    return generateOpenAiImages(input);
  }

  if (process.env.IMAGE_API_URL) {
    return generateRemoteImages(input);
  }
  return generateMockImages(input);
}
