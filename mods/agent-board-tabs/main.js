// Terminals layout's draggable top bar: space picker, tabs, and window controls.

import { View, div, svg, image } from "gpui-kit";
import { h_flex, ScrollHandle } from "gpui-base";
import { layout, spaces, panes, run, theme, home, openOverlay, window as win } from "herdr";
import { elapsed } from "./elapsed.js";

const C = {
  tray: "#1d1f22",
  // The shown tab stands out; a hovered one only hints, so the two never look alike.
  tab: "#34373c",
  tabEdge: "#4a4d53",
  hover: "#ffffff07",
  edge: "#383b40",
  chip: "#252628",
  text: "#e8e9eb",
  dim: "#8b8f95",
};

function folder(cwd) {
  if (!cwd) return "";
  const h = home();
  return cwd === h ? "~" : cwd.startsWith(h + "/") ? "~" + cwd.slice(h.length) : cwd;
}

// The pane a tab's tab speaks for: the focused one, else its agent, else the first.
function lead(all, id) {
  const mine = all.filter((p) => p.tab === id);
  return mine.find((p) => p.focused) ?? mine.find((p) => p.program?.agent) ?? mine[0];
}

// The program's tile from the app's table: its color, its glyph (or logo) on it.
function tile(t, p) {
  const g = p?.program;
  const dot = p?.status && p.status !== "idle" ? t[p.status] : null;
  return div()
    .relative()
    .flex_none()
    .w(26)
    .h(26)
    .rounded(7)
    .border_1()
    .border_color("#ffffff14")
    .bg(g?.tile ?? C.chip)
    .flex()
    .items_center()
    .justify_center()
    .when(Boolean(g?.icon), (el) =>
      el.child(g.tint ? svg(g.icon).size(15).text_color(g.color ?? C.text) : image(g.icon).w(15).h(15)),
    )
    .when(Boolean(dot), (el) =>
      el.child(div().absolute().top(-4).right(-4).w(11).h(11).rounded_full().border_2().border_color(C.tray).bg(dot)),
    );
}

// A control in the draggable bar: the press is its own, not the window's
// (a right press there would open the system's window menu).
function own(el) {
  return el.on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_mouse_down("right", (_e, cx) => cx.stop_propagation());
}

function windowButton(id, icon, command) {
  return own(
    div()
      .id(id)
      .flex_none()
      .w(24)
      .h(24)
      .rounded_full()
      .flex()
      .items_center()
      .justify_center()
      .bg(C.chip)
      .text_color(C.dim)
      .cursor_pointer()
      .hover((s) => s.bg(C.edge).text_color(C.text))
      .on_click(() => run(command))
      .child(svg(`mods/agent-board-tabs/${icon}.svg`).size(14)),
  );
}

function iconButton(id, icon, label, onClick) {
  return own(div())
    .id(id)
    .flex_none()
    .p(7)
    .rounded(8)
    .text_color(C.dim)
    .cursor_pointer()
    .hover((s) => s.bg(C.chip).text_color(C.text))
    .accessibility_label(label)
    .tooltip(label)
    .on_click(onClick)
    .child(svg(`mods/agent-board-tabs/${icon}.svg`).size(17));
}

export default class TerminalsBar extends View {
  init() {
    this.scroll = ScrollHandle.new();
    this.active = null;
    this.clock = null;
  }

  tickWhileWorking(cx, on) {
    if (!on) {
      this.clock?.cancel();
      this.clock = null;
    } else if (!this.clock) {
      this.clock = cx.timer.every(1000, tick => {
        if (!win()?.visible) {
          this.clock?.cancel();
          this.clock = null;
          return;
        }
        tick.notify();
      });
    }
  }

  render(cx) {
    const t = theme();
    const space = spaces().find((p) => p.active);
    const w = win() ?? {};
    this.tickWhileWorking(cx, w.visible && space?.tabs.some(c => Number.isFinite(c.working_since)));
    if (!space) return div();
    const all = panes();
    const now = Date.now();
    const active = space.tabs.findIndex(c => c.active);
    const activeId = space.tabs[active]?.id;
    if (activeId !== this.active) {
      this.active = activeId;
      if (active >= 0) this.scroll.scroll_to_item(active);
    }
    const boardHidden = layout()?.children?.find(node => node.id === "agent-board")?.hidden;

    const tab = (c) => {
      const p = lead(all, c.id);
      const where = folder(p?.cwd);
      // A working pane can share a tab with a blocked pane, which takes
      // precedence in tab.status but should not hide the working clock.
      const timed = Number.isFinite(c.working_since) || c.status === "working";
      const time = timed ? elapsed(c.working_since, now) : null;
      return own(h_flex())
        .id(`tm-${c.id}`)
        .flex_shrink(1)
        .w(260)
        .min_w(timed ? 140 : 100)
        .h_full()
        .pl(5)
        .pr(12)
        .gap(9)
        .items_center()
        .rounded(13)
        .border_1()
        .cursor_pointer()
        .text_size(13)
        .when(c.active, (el) => el.bg(C.tab).border_color(C.tabEdge))
        .when(!c.active, (el) => el.border_color("#00000000").hover((s) => s.bg(C.hover)))
        .on_click(() => run("tab.select", { id: c.id }))
        .on_mouse_down("right", () =>
          openOverlay({ mod: "menu", kind: "popup", width: 200, props: { tab: "tab", target: { id: c.id, space: space.id } } }),
        )
        .child(tile(t, p))
        .child(
          h_flex()
            .flex_1()
            .min_w(0)
            .gap(6)
            .child(div().truncate().text_color(c.active ? C.text : "#c4c6ca").child(c.name))
            .when(Boolean(where), (el) => el.child(div().truncate().text_color(C.dim).child(where))),
        )
        .when(timed, el => el.child(div().id(`work-time-${c.id}`).flex_none().px(6).h(19)
          .rounded(5).bg(C.chip).flex().items_center().text_size(11).font_semibold()
          .text_color(t.working).tooltip(time === "—" ? "Working · start time unavailable" : "Time working this run")
          .child(time)));
    };

    return h_flex()
      .size_full()
      .gap(8)
      .items_center()
      // macOS: the window buttons sit here (the layout's traffic_lights).
      .when(w.platform === "macos" && w.titlebar === "none" && !w.fullscreen, (el) => el.pl(72))
      .child(
        own(h_flex())
          .id("tm-space")
          .flex_none()
          .h(30)
          .pl(10)
          .pr(12)
          .gap(8)
          .items_center()
          .rounded_full()
          .bg(C.chip)
          .cursor_pointer()
          .text_size(13)
          .text_color(C.dim)
          .hover((s) => s.text_color(C.text))
          .on_click(() => openOverlay({ mod: "picker", kind: "popup", at: "top", offset: 40, width: 640, height: 0.8 }))
          .child(svg("mods/agent-board-tabs/stack.svg").size(15))
          .child(div().max_w(160).truncate().text_color(C.text).child(space.name)),
      )
      .child(
        h_flex()
          .id("tm-tab-scroll")
          .flex_shrink(1)
          .min_w(0)
          .h(36)
          .overflow_x_scroll()
          .track_scroll(this.scroll)
          .on_size_change((_size, cx) => {
            if (active >= 0) { this.scroll.scroll_to_item(active); cx.notify(); }
          })
          .p(3)
          .gap(3)
          .rounded(16)
          .bg(C.tray)
          .children(space.tabs.map(tab)),
      )
      .child(div().flex_1())
      .child(iconButton("tm-board", "board", boardHidden ? "Show Agent Board" : "Hide Agent Board",
        () => run("layout.toggle", { id: "agent-board" })))
      .child(iconButton("tm-keys", "command", "Command palette", () => run("app.palette")))
      .child(iconButton("tm-new", "plus", "New tab", () => run("tab.new", { space: space.id })))
      .when(Boolean(w.buttons), (el) =>
        el.child(
          h_flex()
            .flex_none()
            .pl(6)
            .pr(4)
            .gap(8)
            .child(windowButton("tm-min", "win-min", "window.minimize"))
            .child(windowButton("tm-max", w.maximized ? "win-restore" : "win-max", "window.maximize"))
            .child(windowButton("tm-close", "win-close", "window.close")),
        ),
      );
  }
}
