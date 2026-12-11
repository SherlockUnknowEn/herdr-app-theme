// Agent Board pane header with the same unfocused veil as its terminal.

import { View, div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { focused, home, layout, panes, props, run, theme } from "herdr";


function folder(cwd) {
  if (!cwd) return "";
  const h = home();
  return cwd === h ? "~" : cwd.startsWith(h + "/") ? "~" + cwd.slice(h.length) : cwd;
}

function veilColor() {
  const workspace = layout()?.children?.find(node => node.id === "workspace");
  const frame = workspace?.children?.find(node => node.id === "main")?.content?.pane;
  const veil = frame?.veil;
  if (!Number.isFinite(veil) || veil <= 0) return null;
  const alpha = Math.round(Math.min(1, veil) * 255).toString(16).padStart(2, "0");
  return `${theme().background.slice(0, 7)}${alpha}`;
}

export default class AgentBoardPane extends View {
  init() { this.selectedPane = null; }

  me() {
    return panes().find((p) => p.pane === props()?.pane);
  }

  button(id, icon, command, args) {
    return div()
      .id(id)
      .p(4)
      .rounded(5)
      .text_color("#5d6168")
      .cursor_pointer()
      .hover((s) => s.bg("#ffffff0d").text_color("#d6d8db"))
      .on_click((_e, cx) => {
        cx.stop_propagation();
        run(command, args);
      })
      .child(svg(`mods/pane/${icon}.svg`).size(15));
  }

  render() {
    const p = this.me();
    if (!p) return div();
    const pane = p.pane;
    // Keep the last selected pane bright when a popup temporarily owns focus.
    this.selectedPane = focused()?.pane ?? this.selectedPane;
    const active = p.focused || this.selectedPane === pane;
    const veil = !active && !p.zoomed && this.selectedPane ? veilColor() : null;
    const g = p.program;
    const where = folder(p.cwd);
    // Shells often put the folder in their title already.
    const title = p.title || "shell";
    const dir = where && !title.includes(where) && !/^[~/]/.test(title) ? where : "";
    return h_flex()
      .id(`tm-head-${pane}`)
      .relative()
      .size_full()
      .pl(12)
      .pr(8)
      .gap(8)
      .items_center()
      .text_size(14)
      .on_click(() => run("pane.focus", { pane }))
      .when(Boolean(g?.icon), (el) =>
        el.child(g.tint ? svg(g.icon).size(16).flex_none().text_color("#d6d8db") : image(g.icon).w(15).h(15).flex_none()),
      )
      .child(div().flex_none().max_w(320).truncate().font_semibold().text_color(active ? "#e8e9eb" : "#a9adb3").child(title))
      .child(div().flex_1().truncate().text_color("#8b8f95").child(dir))
      .child(this.button(`th-r-${pane}`, "split-right", "pane.split", { direction: "right", pane }))
      .child(this.button(`th-d-${pane}`, "split-down", "pane.split", { direction: "down", pane }))
      .child(this.button(`th-z-${pane}`, p.zoomed ? "unzoom" : "zoom", "pane.zoom", { pane }))
      .child(this.button(`th-x-${pane}`, "close", "pane.close", { pane }))
      .when(Boolean(veil), el => el.child(div().absolute().inset_0().bg(veil)));
  }
}
