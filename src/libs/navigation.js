/**
 * @file navigation.js
 * @description 页面导航与独立窗口/标签页打开工具函数
 */
import { MSG_OPEN_OPTIONS } from "../config/msg";
import { isExt } from "./client";

export async function openOptionsPage(path = "") {
  const hash = path ? (path.startsWith("#") ? path : `#${path}`) : "";
  if (process.env.REACT_APP_CLIENT !== "web" && isExt) {
    // Keep extension messaging out of the standalone website's module graph.
    const { sendBgMsg } = require("./msg");
    return sendBgMsg(MSG_OPEN_OPTIONS, { path: hash });
  }
  window.open(
    `${process.env.REACT_APP_OPTIONSPAGE}${hash}`,
    "_blank",
    "noopener,noreferrer"
  );
}
