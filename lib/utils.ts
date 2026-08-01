import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// This check can be removed, it is just for tutorial purposes
export const hasEnvVars =
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// 把 Supabase 常见报错映射成中文；未收录的报错保留原文，功能不变
const AUTH_ERROR_MAP: Record<string, string> = {
  "Invalid login credentials": "邮箱或密码不正确",
  "Email not confirmed": "邮箱尚未验证，请先查收验证邮件",
  "User already registered": "该邮箱已注册，请直接登录",
  "Password should be at least 6 characters": "密码至少需要 6 位",
  "Unable to validate email address: invalid format": "邮箱格式不正确",
  "Signups not allowed for this instance": "当前未开放注册",
  "Email logins are not enabled": "邮箱登录未启用",
  "Invalid API key": "服务配置错误，请联系管理员",
};

export function translateAuthError(message: string): string {
  return AUTH_ERROR_MAP[message] ?? message;
}
