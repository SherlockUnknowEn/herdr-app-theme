import { View, div, svg, image } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle } from "gpui-base";
import { home, layout, openOverlay, panes, props, run, spaces, terminals, theme, window as win } from "herdr";
import { elapsed } from "./elapsed.js";
import { taskTitle } from "./task-title.js";
import { sshLabel } from "./ssh-label.js";

const icon = name => svg(`mods/agent-board-left-tabs/${name}.svg`);
const stop = (_event, cx) => cx.stop_propagation();

function folder(cwd) {
  if (!cwd) return "";
  const base = home();
  return cwd === base ? "~" : cwd.startsWith(base + "/") ? "~" + cwd.slice(base.length) : cwd;
}

function tabDisplay(tab, inTab, byAddress) {
  // The tab follows its first titled agent in pane order, not whichever pane has focus.
  let task;
  let source;
  for (const pane of inTab) {
    if (!pane.program?.agent && !pane.status) continue;
    task = taskTitle(pane);
    if (task) { source = pane; break; }
  }
  if (!source) {
    for (const pane of inTab) {
      const remote = sshLabel(pane, byAddress.get(pane.terminal));
      if (remote) return { name: tab.named ? tab.name : remote.name, detail: remote.detail, pane };
    }
  }
  const pane = source ?? inTab.find(p => p.program?.agent || p.status) ?? inTab.find(p => p.focused) ?? inTab[0];
  const path = folder(pane?.cwd);
  const dir = path.split(/[\\/]+/).filter(Boolean).at(-1);
  const name = tab.named ? tab.name : task || pane?.name || dir || `Tab ${tab.index}`;
  const detail = path && path !== name ? path : pane?.program?.name || "";
  return { name, detail: detail === name ? "" : detail, pane };
}

function tile(t, program, status) {
  const dot = status && status !== "idle" ? t[status] : null;
  return div().relative().size(29).rounded(7).flex_none().flex().items_center().justify_center()
    .bg(program?.tile ?? t.raised).border_1().border_color(t.border)
    .child(program?.icon
      ? (program.tint ? svg(program.icon).size(15).text_color(program.color ?? t.foreground) : image(program.icon).size(15))
      : icon("stack").size(14).text_color(t.dim))
    .when(Boolean(dot), el => el.child(div().absolute().top(-3).right(-3).size(10).rounded_full()
      .border_2().border_color(t.surface).bg(dot)));
}

function control(t, name, glyph, label, action) {
  return div().id(`left-${name}`).size(30).flex_none().rounded(7).flex().items_center().justify_center()
    .cursor_pointer().text_color(t.dim).hover(s => s.bg(t.raised).text_color(t.foreground))
    .accessibility_label(label).tooltip(label)
    .on_mouse_down("left", stop).on_mouse_down("right", stop)
    .on_click(action).child(icon(glyph).size(16));
}

function toolbar(t, space, w) {
  const workspace = layout()?.children?.find(node => node.id === "workspace");
  const sidebar = workspace?.children?.find(node => node.id === "left-sidebar");
  const hidden = sidebar?.children?.find(node => node.id === "agent-board")?.hidden;
  return h_flex().size_full().gap(8).items_center()
    .when(w.platform === "macos" && w.titlebar === "none" && !w.fullscreen, el => el.pl(72))
    .when(Boolean(space), el => el.child(h_flex().id("left-space").h(30).px(11).gap(8).rounded_full()
      .flex_none().items_center().bg(t.raised).text_color(t.muted).text_size(13).cursor_pointer()
      .accessibility_label("Choose a space").tooltip("Choose a space")
      .hover(s => s.text_color(t.foreground)).on_mouse_down("left", stop).on_mouse_down("right", stop)
      .on_click(() => openOverlay({ mod: "picker", kind: "popup", at: "top", offset: 40, width: 640, height: 0.8 }))
      .child(icon("stack").size(15).flex_none())
      .child(div().max_w(160).truncate().text_color(t.foreground).child(space.name))))
    .child(div().flex_1())
    .child(control(t, "board", "board", hidden ? "Show Agent Board" : "Hide Agent Board",
      () => run("layout.toggle", { id: "agent-board" })))
    .child(control(t, "palette", "command", "Command palette", () => run("app.palette")))
    .when(Boolean(space), el => el.child(control(t, "new", "plus", "New tab", () => run("tab.new", { space: space.id }))))
    .when(Boolean(w.buttons), el => el.child(h_flex().flex_none().gap(4)
      .child(control(t, "min", "win-min", "Minimize", () => run("window.minimize")))
      .child(control(t, "max", w.maximized ? "win-restore" : "win-max", w.maximized ? "Restore" : "Maximize", () => run("window.maximize")))
      .child(control(t, "close", "win-close", "Close window", () => run("window.close")))));
}

function tabRow(t, space, tab, inTab, byAddress, now) {
  const { name, detail, pane } = tabDisplay(tab, inTab, byAddress);
  // A blocked pane can take precedence in tab.status while another pane is working.
  const timed = Number.isFinite(tab.working_since) || tab.status === "working";
  const time = timed ? elapsed(tab.working_since, now) : null;
  return h_flex().id(`left-tab-${tab.id}`).w_full().min_w(0).h(48).flex_none().px(8).gap(8)
    .items_center().rounded(8).border_1().cursor_pointer()
    .when(tab.active, el => el.bg(t.selected).border_color(t.accent))
    .when(!tab.active, el => el.border_color("#00000000").hover(s => s.bg(t.hover)))
    .accessibility_label([name, tab.active ? "Current tab" : "", detail, time ? `Working: ${time}` : ""].filter(Boolean).join(", "))
    .tooltip([name, detail].filter(Boolean).join(" · "))
    .on_click(() => run("tab.select", { id: tab.id }))
    .on_mouse_down("right", () => openOverlay({ mod: "menu", kind: "popup", width: 200,
      props: { tab: "tab", target: { id: tab.id, space: space.id } } }))
    .child(tile(t, pane?.program, tab.status))
    .child(v_flex().flex_1().min_w(0).gap(1)
      .child(div().truncate().text_size(13).font_semibold().text_color(t.foreground).child(name))
      .when(Boolean(detail), el => el.child(div().truncate().text_size(11).text_color(t.muted).child(detail))))
    .when(timed, el => el.child(h_flex().id(`left-time-${tab.id}`).h(19).px(5).rounded(5).flex_none()
      .items_center().bg(t.raised).text_color(t.working).text_size(11).font_semibold()
      .tooltip(time === "—" ? "Working · start time unavailable" : "Time working this run").child(time)));
}

export default class LeftTabs extends View {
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
    const space = spaces().find(item => item.active);
    const w = win() ?? {};
    if (props()?.part === "toolbar") return toolbar(t, space, w);

    const tabs = space?.tabs ?? [];
    this.tickWhileWorking(cx, w.visible && tabs.some(tab => Number.isFinite(tab.working_since)));
    const active = tabs.findIndex(tab => tab.active);
    if (tabs[active]?.id !== this.active) {
      this.active = tabs[active]?.id;
      if (active >= 0) this.scroll.scroll_to_item(active);
    }
    const byAddress = new Map(terminals().map(terminal => [terminal.address, terminal]));
    const byTab = new Map(tabs.map(tab => [tab.id, []]));
    for (const pane of panes()) byTab.get(pane.tab)?.push(pane);
    const now = Date.now();

    return v_flex().size_full().min_w(0).min_h(0).rounded(10).bg(t.surface)
      .border_1().border_color(t.border).overflow_hidden()
      .child(h_flex().h(36).px(11).flex_none().items_center().justify_between().border_b_1().border_color(t.border)
        .child(div().text_size(12).font_semibold().text_color(t.foreground).child("Tabs"))
        .child(div().text_size(10).text_color(t.muted).child(String(tabs.length))))
      .child(v_flex().id("left-tab-scroll").flex_1().min_h(0).p(5).gap(3)
        .overflow_y_scrollbar().mode("hover").track_scroll(this.scroll)
        .on_size_change((_size, cx) => {
          if (active >= 0) { this.scroll.scroll_to_item(active); cx.notify(); }
        })
        .children(tabs.length ? tabs.map(tab => tabRow(t, space, tab, byTab.get(tab.id), byAddress, now)) : [
          div().p(6).text_size(11).text_color(t.muted).child("No tabs"),
        ]));
  }
}
