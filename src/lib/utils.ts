import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function overlayOpen(): boolean {
  return typeof document !== "undefined" && !!document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');
}
