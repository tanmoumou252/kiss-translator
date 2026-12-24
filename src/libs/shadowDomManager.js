import React from "react";
import ReactDOM from "react-dom/client";
import { CacheProvider } from "@emotion/react";
import createCache from "@emotion/cache";
import { logger } from "./log";
import {
  disposeShadowHost,
  isolateShadowHost,
  mountShadowHost,
  setShadowHostVisible,
} from "./shadowHost";

// 每次脚本求值领取唯一的求值周期标识，写入宿主的 data-kiss-ui 属性值
// （标记的存在性语义不变；值槽由空串演进为求值戳）。标识仅作求值区分，
// 不作保密用途；随机段保证同一隔离世界内重复注入严格互异。
const EVALUATION_EPOCH = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export default class ShadowDomManager {
  #hostElement = null;
  #reactRoot = null;
  #isVisible = false;
  #isProcessing = false;
  #cleanupHostMount = null;
  #cache = null;
  #renderProps = null;

  _id;
  _className;
  _ReactComponent;
  _props;

  constructor({ id, className = "", reactComponent, props = {}, rootElement }) {
    if (!id || !reactComponent) {
      throw new Error("ID and a React Component must be provided.");
    }
    this._id = id;
    this._className = className;
    this._ReactComponent = reactComponent;
    this._props = props;
    this._rootElement = rootElement;
  }

  get isVisible() {
    return this.#isVisible && Boolean(this.#hostElement?.isConnected);
  }

  /**
   * 显示组件
   * // REVIEW: 热更新 props 失效漏洞。
   * // 如果组件当前已被挂载且处于隐藏状态，此时调用 `show(props)` 并传入了新的 props，
   * // 由于 `this.#hostElement` 已经存在，执行流会直接跳过 `#mount()` 重新挂载渲染的过程，
   * // 仅仅同步修改样式为显示状态 `this.#hostElement.style.display = ""`。
   * // 这导致新传入的 `props` 根本没有应用并渲染到界面上，仍然只显示先前挂载时的旧属性值。
   * @param {Object} props - 可选的新 props
   */
  show(props) {
    if (this.isVisible || this.#isProcessing) {
      return;
    }

    if (this.#hostElement && !this.#hostElement.isConnected) {
      this.#unmount();
    }

    if (!this.#hostElement) {
      this.#isProcessing = true;
      try {
        this.#mount(props || this._props);
      } catch (error) {
        this.#unmount();
        logger
          .child("shadow-dom-manager")
          .warn("Failed to mount component; id:", this._id, error);
        this.#isProcessing = false;
        return;
      } finally {
        this.#isProcessing = false;
      }
    }

    setShadowHostVisible(this.#hostElement, true);
    this.#isVisible = true;
  }

  hide() {
    if (!this.#isVisible || !this.#hostElement) {
      return;
    }
    setShadowHostVisible(this.#hostElement, false);
    this.#isVisible = false;
  }

  destroy() {
    this.#unmount();
  }

  #unmount() {
    this.#cleanupHostMount?.();
    this.#cleanupHostMount = null;
    if (!this.#hostElement) {
      return;
    }
    this.#isProcessing = true;

    if (this.#reactRoot) {
      this.#reactRoot.unmount();
    }

    // 宿主可能由同一求值周期的另一实例挂载（协作复用分支仅接管引用）。
    // 移除前先 dispose：派发 dispose 事件触发所有者的 cleanup，移除其
    // 文档级监听，避免后续 fullscreenchange 把已移除的宿主重新挂回。
    // dispose 幂等，对所有者自身的卸载路径无副作用。
    disposeShadowHost(this.#hostElement);
    this.#hostElement.remove();

    this.#hostElement = null;
    this.#reactRoot = null;
    this.#cache?.sheet.flush();
    this.#cache = null;
    this.#renderProps = null;
    this.#isVisible = false;
    this.#isProcessing = false;
    logger
      .child("shadow-dom-manager")
      .debug("Component destroyed; id:", this._id);
  }

  toggle(props) {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show(props || this._props);
    }
  }

  #mount(props) {
    const existing = document.getElementById(this._id);
    let foreignHost = null;

    if (existing?.hasAttribute("data-kiss-ui")) {
      const stamp = existing.getAttribute("data-kiss-ui");
      if (
        stamp === EVALUATION_EPOCH &&
        existing.isConnected &&
        existing.shadowRoot
      ) {
        // 同一求值周期的宿主：复用既有元素与其 Shadow DOM 和渲染树，
        // 仅接管引用；挂载生命周期仍归原实例，避免二次 attachShadow 抛错
        // 与重复创建 React root。
        this.#hostElement = existing;
        this.#renderProps = props;
        return;
      }
      // 戳非当前求值（含旧格式空串戳），或戳相同但宿主残缺（断连 / 无
      // shadowRoot）：视为更早求值周期的残留或残缺宿主，待新宿主构建
      // 完成后退役。
      foreignHost = existing;
    }

    // 先完整构建新宿主，再退役旧宿主：构建中途抛错时旧宿主仍留在文档中
    // 可用，show() 的 catch 经 #unmount 清理半成品新宿主。
    const host = document.createElement("div");
    host.id = this._id;
    host.setAttribute("data-kiss-ui", EVALUATION_EPOCH);
    if (this._className) {
      host.className = this._className;
    }
    isolateShadowHost(host);

    this.#hostElement = host;
    this.#cleanupHostMount = mountShadowHost(host, this._rootElement, {
      onReconnect: () => this.#refreshStyles(),
    });
    const shadowContainer = host.attachShadow({ mode: "open" });
    const appRoot = document.createElement("div");
    appRoot.className = `${this._id}_wrapper notranslate`;
    appRoot.setAttribute("data-kiss-ui", "");
    shadowContainer.appendChild(appRoot);

    this.#renderProps = props;
    this.#reactRoot = ReactDOM.createRoot(appRoot);
    this.#refreshStyles();

    if (foreignHost && foreignHost !== host) {
      disposeShadowHost(foreignHost);
      foreignHost.remove();
    }
  }

  #refreshStyles() {
    this.#cache?.sheet.flush();
    this.#cache = createCache({
      key: this._id,
      prepend: true,
      container: this.#hostElement.shadowRoot,
    });

    const enhancedProps = {
      ...this.#renderProps,
      onClose: this.hide.bind(this),
    };

    const ComponentToRender = this._ReactComponent;
    // Changing only the cache reinserts Emotion rules without resetting panel
    // inputs, visibility, or any other state owned by the existing React tree.
    this.#reactRoot.render(
      <React.StrictMode>
        <CacheProvider value={this.#cache}>
          <ComponentToRender {...enhancedProps} />
        </CacheProvider>
      </React.StrictMode>
    );
  }
}
