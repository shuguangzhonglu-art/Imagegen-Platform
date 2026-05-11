"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createGenerationTask } from "@/lib/services/tasks";
import { redeemCodeForUser } from "@/lib/services/wallet";
import { withMessage } from "@/lib/utils/flash";

const taskSchema = z.object({
  prompt: z.string().min(8, "提示词至少需要 8 个字符"),
  sourceImagePath: z.string().optional(),
  style: z.string().optional(),
  size: z.string().min(1, "请选择尺寸"),
  quantity: z.coerce.number().int().min(1).max(4),
  quality: z.string().optional(),
});

export async function createTaskAction(formData: FormData) {
  const user = await requireUser();
  const parsed = taskSchema.safeParse({
    prompt: String(formData.get("prompt") ?? ""),
    sourceImagePath: String(formData.get("sourceImagePath") ?? "") || undefined,
    style: String(formData.get("style") ?? "") || "自由创作",
    size: String(formData.get("size") ?? ""),
    quantity: Number(formData.get("quantity") ?? 1),
    quality: String(formData.get("quality") ?? "") || "高细节质量",
  });

  if (!parsed.success) {
    redirect(withMessage("/studio", "error", parsed.error.issues[0]?.message ?? "任务参数不完整"));
  }

  if (parsed.data.sourceImagePath) {
    const source = await prisma.generatedImage.findFirst({
      where: {
        userId: user.id,
        filePath: parsed.data.sourceImagePath,
      },
    });

    if (!source) {
      redirect(withMessage("/studio", "error", "输入图片不存在或无权使用"));
    }
  }

  try {
    await createGenerationTask({
      userId: user.id,
      prompt: parsed.data.prompt,
      sourceImagePath: parsed.data.sourceImagePath,
      style: parsed.data.style ?? "自由创作",
      size: parsed.data.size,
      quantity: parsed.data.quantity,
      quality: parsed.data.quality ?? "高细节质量",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "任务提交失败";
    redirect(withMessage("/studio", "error", message));
  }

  redirect(withMessage("/studio", "success", "任务已提交，系统将按顺序开始生成"));
}

export async function redeemCodeAction(formData: FormData) {
  const user = await requireUser();
  const code = String(formData.get("code") ?? "").trim().toUpperCase();

  if (!code) {
    redirect(withMessage("/credits", "error", "请输入卡密后再提交"));
  }

  try {
    const result = await redeemCodeForUser({ userId: user.id, code });
    redirect(withMessage("/credits", "success", `兑换成功，已入账 ${result.redeemCode.creditAmount} 积分`));
  } catch (error) {
    const message = error instanceof Error ? error.message : "卡密兑换失败";
    redirect(withMessage("/credits", "error", message));
  }
}
