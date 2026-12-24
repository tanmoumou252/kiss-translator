import React, { act, useState } from "react";
import styled from "@emotion/styled";
import ShadowDomManager from "./shadowDomManager";
import { SHADOW_HOST_ATTRIBUTE } from "./shadowHost";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const CounterButton = styled.button({ color: "red" });

function CounterPanel({ label = "" }) {
  const [count, setCount] = useState(0);
  return (
    <CounterButton onClick={() => setCount(count + 1)}>
      {label}
      {count}
    </CounterButton>
  );
}

function StaticPanel() {
  return null;
}

describe("ShadowDomManager fullscreen lifecycle", () => {
  let fullscreenElement;
  let originalFullscreen;
  let managers;
  let pageElements;

  beforeEach(() => {
    fullscreenElement = null;
    originalFullscreen = Object.getOwnPropertyDescriptor(
      document,
      "fullscreenElement"
    );
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      get: () => fullscreenElement,
    });
    managers = [];
    pageElements = [];
  });

  afterEach(() => {
    act(() => managers.forEach((manager) => manager.destroy()));
    pageElements.forEach((element) => element.remove());
    if (originalFullscreen) {
      Object.defineProperty(document, "fullscreenElement", originalFullscreen);
    } else {
      delete document.fullscreenElement;
    }
  });

  function createManager(options = {}) {
    const manager = new ShadowDomManager({
      id: "fullscreen-panel",
      reactComponent: CounterPanel,
      ...options,
    });
    managers.push(manager);
    act(() => manager.show());
    return manager;
  }

  function addSection() {
    const section = document.createElement("section");
    document.body.appendChild(section);
    pageElements.push(section);
    return section;
  }

  function enterFullscreen(element) {
    fullscreenElement = element;
    act(() => document.dispatchEvent(new Event("fullscreenchange")));
  }

  test("preserves rendered state and hidden state while changing fullscreen roots", () => {
    const manager = createManager();
    const host = document.getElementById("fullscreen-panel");
    expect(host.hasAttribute("data-kiss-ui")).toBe(true);
    expect(
      host.shadowRoot
        .querySelector(".fullscreen-panel_wrapper")
        .hasAttribute("data-kiss-ui")
    ).toBe(true);
    const button = host.shadowRoot.querySelector("button");
    act(() => button.click());
    expect(button.textContent).toBe("1");

    const section = addSection();
    for (const target of [document.body, section, null]) {
      enterFullscreen(target);
      expect(host.parentElement).toBe(target || document.documentElement);
      expect(host.shadowRoot.querySelector("button")).toBe(button);
      expect(button.textContent).toBe("1");
      expect(manager.isVisible).toBe(true);
    }

    act(() => manager.hide());
    enterFullscreen(section);
    expect(manager.isVisible).toBe(false);
    expect(host.style.getPropertyValue("display")).toBe("none");
    act(() => manager.show());
    expect(manager.isVisible).toBe(true);
    expect(button.textContent).toBe("1");
    expect(host.style.getPropertyValue("display")).toBe("block");
  });

  test("mounts in current shadow fullscreen and reports a connected host", () => {
    const section = addSection();
    const shadowRoot = section.attachShadow({ mode: "open" });
    const inner = document.createElement("div");
    shadowRoot.appendChild(inner);
    Object.defineProperty(shadowRoot, "fullscreenElement", { value: inner });
    enterFullscreen(section);

    const manager = createManager();
    const host = inner.querySelector("#fullscreen-panel");
    expect(host).not.toBeNull();
    expect(manager.isVisible).toBe(true);
    expect(host.shadowRoot.querySelector("button").textContent).toBe("0");

    enterFullscreen(null);
    expect(host.parentElement).toBe(document.documentElement);
    expect(manager.isVisible).toBe(true);
  });

  test("honors an explicit root even when fullscreen changes", () => {
    const explicitRoot = addSection();
    const manager = createManager({ rootElement: explicitRoot });
    const host = document.getElementById("fullscreen-panel");

    enterFullscreen(document.body);
    expect(host.parentElement).toBe(explicitRoot);
    expect(manager.isVisible).toBe(true);
  });

  test.each(["contents", "ancestor"])(
    "restores styles and panel state after the fullscreen %s are removed",
    (removedPart) => {
      const manager = createManager();
      const host = document.getElementById("fullscreen-panel");
      const button = host.shadowRoot.querySelector("button");
      act(() => button.click());
      const section = addSection();
      enterFullscreen(section);
      const oldStyles = Array.from(host.shadowRoot.querySelectorAll("style"));
      expect(oldStyles.length).toBeGreaterThan(0);

      if (removedPart === "contents") section.replaceChildren();
      else section.remove();
      enterFullscreen(null);

      expect(manager.isVisible).toBe(true);
      expect(host.parentNode).toBe(document.documentElement);
      expect(host.shadowRoot.querySelector("button")).toBe(button);
      expect(button.textContent).toBe("1");
      expect(oldStyles.every((style) => !style.isConnected)).toBe(true);
      const restoredStyles = Array.from(
        host.shadowRoot.querySelectorAll("style")
      );
      expect(restoredStyles.length).toBeGreaterThan(0);
      expect(restoredStyles.every((style) => !oldStyles.includes(style))).toBe(
        true
      );
    }
  );

  test("keeps hidden visibility and the last mounted props during style recovery", () => {
    const manager = new ShadowDomManager({
      id: "fullscreen-panel",
      reactComponent: CounterPanel,
      props: { label: "initial " },
    });
    managers.push(manager);
    act(() => manager.show({ label: "custom " }));
    const host = document.getElementById("fullscreen-panel");
    const button = host.shadowRoot.querySelector("button");
    act(() => button.click());
    const section = addSection();
    enterFullscreen(section);
    act(() => manager.hide());
    section.remove();
    enterFullscreen(null);

    expect(manager.isVisible).toBe(false);
    expect(host.style.display).toBe("none");
    expect(button.textContent).toBe("custom 1");
    act(() => manager.show());
    expect(host.shadowRoot.querySelector("button")).toBe(button);
    expect(button.textContent).toBe("custom 1");
  });

  test("replaces a removed host and does not retain listeners for old hosts", () => {
    const manager = createManager();
    const oldHost = document.getElementById("fullscreen-panel");
    oldHost.remove();
    expect(manager.isVisible).toBe(false);

    act(() => manager.show());
    const newHost = document.getElementById("fullscreen-panel");
    expect(newHost).not.toBe(oldHost);
    expect(manager.isVisible).toBe(true);

    document.documentElement.appendChild(oldHost);
    pageElements.push(oldHost);
    enterFullscreen(document.body);
    expect(oldHost.parentElement).toBe(document.documentElement);
    expect(newHost.parentElement).toBe(document.body);
    expect(oldHost.shadowRoot.querySelector("button")).toBeNull();
  });

  test("destroy releases the React root and fullscreen listener while detached", () => {
    const manager = createManager();
    const host = document.getElementById("fullscreen-panel");
    host.remove();

    act(() => manager.destroy());
    expect(manager.isVisible).toBe(false);
    expect(host.shadowRoot.querySelector("button")).toBeNull();

    document.documentElement.appendChild(host);
    pageElements.push(host);
    enterFullscreen(document.body);
    expect(host.parentElement).toBe(document.documentElement);
  });

  test("does not resurrect a host after the reusing manager destroys it", () => {
    const owner = createManager();
    const host = document.getElementById("fullscreen-panel");

    const reuser = createManager();
    expect(document.getElementById("fullscreen-panel")).toBe(host);

    act(() => reuser.destroy());
    expect(host.isConnected).toBe(false);
    expect(host.getAttribute(SHADOW_HOST_ATTRIBUTE)).toBe("disposed");

    enterFullscreen(document.body);
    expect(document.getElementById("fullscreen-panel")).toBeNull();
    expect(host.parentElement).toBeNull();
    expect(owner.isVisible).toBe(false);
  });
});

describe("ShadowDomManager duplicate mount guard", () => {
  let managers;
  let pageElements;

  beforeEach(() => {
    managers = [];
    pageElements = [];
  });

  afterEach(() => {
    act(() => managers.forEach((manager) => manager.destroy()));
    pageElements.forEach((element) => element.remove());
  });

  function createManager() {
    const manager = new ShadowDomManager({
      id: "fullscreen-panel",
      reactComponent: CounterPanel,
    });
    managers.push(manager);
    return manager;
  }

  test("reuses an existing host with the same id instead of mounting a second one", () => {
    const first = createManager();
    act(() => first.show());
    const host = document.getElementById("fullscreen-panel");

    const second = createManager();
    expect(() => act(() => second.show())).not.toThrow();

    expect(document.querySelectorAll("#fullscreen-panel")).toHaveLength(1);
    expect(document.getElementById("fullscreen-panel")).toBe(host);
    expect(second.isVisible).toBe(true);
    expect(
      host.shadowRoot.querySelectorAll(".fullscreen-panel_wrapper")
    ).toHaveLength(1);
  });

  test("does not hijack a page-owned element with the same id", () => {
    const pageElement = document.createElement("div");
    pageElement.id = "fullscreen-panel";
    document.body.appendChild(pageElement);
    pageElements.push(pageElement);

    const manager = createManager();
    act(() => manager.show());

    expect(document.querySelectorAll("#fullscreen-panel")).toHaveLength(2);
    expect(pageElement.shadowRoot).toBeNull();
    expect(manager.isVisible).toBe(true);
  });

  test("retires a leftover shell without a shadow root instead of leaving it in place", () => {
    const shell = document.createElement("div");
    shell.id = "fullscreen-panel";
    shell.setAttribute("data-kiss-ui", "");
    document.body.appendChild(shell);
    pageElements.push(shell);

    const manager = createManager();
    act(() => manager.show());

    expect(document.querySelectorAll("#fullscreen-panel")).toHaveLength(1);
    expect(shell.shadowRoot).toBeNull();
    expect(manager.isVisible).toBe(true);
    expect(
      document.querySelectorAll("#fullscreen-panel")[0].shadowRoot
    ).not.toBeNull();
    expect(shell.isConnected).toBe(false);
    expect(shell.getAttribute(SHADOW_HOST_ATTRIBUTE)).toBe("disposed");
  });

  test("lets the first manager rebuild its host after a reusing manager destroys it", () => {
    const first = createManager();
    act(() => first.show());
    const originalHost = document.getElementById("fullscreen-panel");

    const second = createManager();
    act(() => second.show());
    act(() => second.destroy());

    expect(document.getElementById("fullscreen-panel")).toBeNull();
    expect(first.isVisible).toBe(false);

    act(() => first.show());
    const rebuiltHost = document.getElementById("fullscreen-panel");
    expect(rebuiltHost).not.toBeNull();
    expect(rebuiltHost).not.toBe(originalHost);
    expect(first.isVisible).toBe(true);
  });
});

describe("ShadowDomManager host ownership", () => {
  let managers;
  let pageElements;

  beforeEach(() => {
    managers = [];
    pageElements = [];
  });

  afterEach(() => {
    managers.forEach(({ manager, runAct }) => runAct(() => manager.destroy()));
    pageElements.forEach((element) => element.remove());
  });

  function createManager(
    ManagerClass = ShadowDomManager,
    options = {},
    runAct = act
  ) {
    const manager = new ManagerClass({
      id: "fullscreen-panel",
      reactComponent: CounterPanel,
      ...options,
    });
    managers.push({ manager, runAct });
    return manager;
  }

  function addForeignHost(stamp, withShadowRoot = true) {
    const host = document.createElement("div");
    host.id = "fullscreen-panel";
    host.setAttribute("data-kiss-ui", stamp);
    if (withShadowRoot) {
      const root = host.attachShadow({ mode: "open" });
      const leftover = document.createElement("div");
      leftover.className = "foreign-wrapper";
      root.appendChild(leftover);
    }
    document.body.appendChild(host);
    pageElements.push(host);
    return host;
  }

  test("T-OWN-1 retires an unregistered leftover host with an empty stamp", () => {
    const leftover = addForeignHost("");
    const manager = createManager();
    act(() => manager.show());

    const host = document.getElementById("fullscreen-panel");
    expect(leftover.isConnected).toBe(false);
    expect(leftover.getAttribute(SHADOW_HOST_ATTRIBUTE)).toBe("disposed");
    expect(document.querySelectorAll("#fullscreen-panel")).toHaveLength(1);
    expect(host).not.toBe(leftover);
    expect(host.getAttribute("data-kiss-ui")).not.toBe("");
    expect(host.shadowRoot.querySelector(".foreign-wrapper")).toBeNull();
    expect(manager.isVisible).toBe(true);
  });

  test("T-OWN-2 retires a host stamped by another evaluation", () => {
    const leftover = addForeignHost("foreign-epoch-stamp");
    const manager = createManager();
    act(() => manager.show());

    const host = document.getElementById("fullscreen-panel");
    expect(leftover.isConnected).toBe(false);
    expect(leftover.getAttribute(SHADOW_HOST_ATTRIBUTE)).toBe("disposed");
    expect(host).not.toBe(leftover);
    expect(host.getAttribute("data-kiss-ui")).not.toBe("foreign-epoch-stamp");
    expect(document.querySelectorAll("#fullscreen-panel")).toHaveLength(1);
    expect(manager.isVisible).toBe(true);
  });

  test("T-OWN-3 ignores hide and destroy from the displaced evaluation", () => {
    const first = createManager();
    act(() => first.show());
    const firstHost = document.getElementById("fullscreen-panel");

    jest.resetModules();
    const NextShadowDomManager = require("./shadowDomManager").default;
    const nextAct = require("react").act;
    const second = createManager(
      NextShadowDomManager,
      { reactComponent: StaticPanel },
      nextAct
    );
    nextAct(() => second.show());
    const secondHost = document.getElementById("fullscreen-panel");
    const secondStamp = secondHost.getAttribute("data-kiss-ui");

    expect(firstHost.isConnected).toBe(false);
    expect(secondHost.isConnected).toBe(true);
    expect(second.isVisible).toBe(true);

    act(() => first.hide());
    expect(secondHost.style.getPropertyValue("display")).toBe("block");
    expect(second.isVisible).toBe(true);
    expect(secondHost.getAttribute("data-kiss-ui")).toBe(secondStamp);

    act(() => first.destroy());
    expect(secondHost.isConnected).toBe(true);
    expect(second.isVisible).toBe(true);
    expect(document.querySelectorAll("#fullscreen-panel")).toHaveLength(1);
    expect(firstHost.isConnected).toBe(false);
  });

  test("T-OWN-4 takes over a host from a fresh module evaluation", () => {
    const first = createManager();
    act(() => first.show());
    const firstHost = document.getElementById("fullscreen-panel");
    const firstStamp = firstHost.getAttribute("data-kiss-ui");

    jest.resetModules();
    const NextShadowDomManager = require("./shadowDomManager").default;
    const nextAct = require("react").act;
    const second = createManager(
      NextShadowDomManager,
      { reactComponent: StaticPanel },
      nextAct
    );
    nextAct(() => second.show());
    const secondHost = document.getElementById("fullscreen-panel");
    const secondStamp = secondHost.getAttribute("data-kiss-ui");

    expect(secondStamp).not.toBe(firstStamp);
    expect(firstHost.isConnected).toBe(false);
    expect(firstHost.getAttribute(SHADOW_HOST_ATTRIBUTE)).toBe("disposed");
    expect(secondHost).not.toBe(firstHost);
    expect(document.querySelectorAll("#fullscreen-panel")).toHaveLength(1);
    expect(second.isVisible).toBe(true);
    expect(document.getElementById("fullscreen-panel")).toBe(secondHost);
  });

  test("T-OWN-5 cooperatively reuses a host stamped by the same evaluation", () => {
    const first = createManager();
    act(() => first.show());
    const host = document.getElementById("fullscreen-panel");
    const stamp = host.getAttribute("data-kiss-ui");
    expect(stamp).not.toBe("");

    const second = createManager();
    act(() => second.show());

    expect(document.getElementById("fullscreen-panel")).toBe(host);
    expect(second.isVisible).toBe(true);
    expect(document.querySelectorAll("#fullscreen-panel")).toHaveLength(1);
    expect(host.getAttribute("data-kiss-ui")).toBe(stamp);
    expect(host.isConnected).toBe(true);
  });

  test("T-OWN-6 lets a displaced evaluation retake the host by retiring the newer one", () => {
    const first = createManager();
    act(() => first.show());
    const firstHost = document.getElementById("fullscreen-panel");
    const firstStamp = firstHost.getAttribute("data-kiss-ui");

    jest.resetModules();
    const NextShadowDomManager = require("./shadowDomManager").default;
    const nextAct = require("react").act;
    const second = createManager(
      NextShadowDomManager,
      { reactComponent: StaticPanel },
      nextAct
    );
    nextAct(() => second.show());
    const secondHost = document.getElementById("fullscreen-panel");
    const secondStamp = secondHost.getAttribute("data-kiss-ui");
    expect(secondStamp).not.toBe(firstStamp);
    expect(firstHost.getAttribute(SHADOW_HOST_ATTRIBUTE)).toBe("disposed");

    act(() => first.show());
    const retakenHost = document.getElementById("fullscreen-panel");

    expect(document.querySelectorAll("#fullscreen-panel")).toHaveLength(1);
    expect(retakenHost).not.toBe(secondHost);
    expect(retakenHost.getAttribute("data-kiss-ui")).toBe(firstStamp);
    expect(secondHost.isConnected).toBe(false);
    expect(secondHost.getAttribute(SHADOW_HOST_ATTRIBUTE)).toBe("disposed");
    expect(first.isVisible).toBe(true);
    expect(second.isVisible).toBe(false);
  });
});
