import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, checking, focused, props, run, setAgentOrder, setShared, shared, terminals, theme, window as win } from "herdr";
import { taskTitle } from "./task-title.js";
import { completion, newestCompletionFirst } from "./completion.js";
import { formatClock, formatWork, trackWork } from "./work-timing.js";

const ACK_KEY = "agent-board.acknowledged-completions";
const WORK_KEY = "agent-board.work-timing";
const readAcks = () => {
  const saved = shared(ACK_KEY);
  return Array.isArray(saved) ? saved : [];
};

const LANES = [
  { key: "blocked", title: "Needs you", empty: "Nothing needs your attention" },
  { key: "working", title: "Working", empty: "No agents working" },
  { key: "done", title: "Done", empty: "No finished or idle agents" },
];

function byPriority(a, b) {
  return Number(b.pinned) - Number(a.pinned) || b.seq - a.seq;
}

function badge(t, agent) {
  const program = agent.program;
  return h_flex().size(28).flex_none().items_center().justify_center().rounded(7)
    .bg(program.tile ?? t.raised).text_color(program.color ?? t.foreground)
    .child(program.icon
      ? (program.tint ? svg(program.icon).size(15) : image(program.icon).size(15))
      : div().text_size(12).font_semibold().child(program.name.slice(0, 1)));
}

function card(t, a, compact, acknowledge) {
  const title = a.pane_name || taskTitle(a) || a.program.name;
  const tab = a.tab_name === String(a.tab_index) ? `Tab ${a.tab_index}` : a.tab_name;
  const where = `${a.space_name} · ${tab}`;
  const { unread, finished } = a;
  const working = a.status === "working";
  const detail = working ? formatClock(a.elapsed) : finished ? formatWork(a.worked) : null;
  const timingLabel = detail === "—" ? "Working time not recorded" : detail ? `${working ? "Working" : "Worked"} ${detail}` : "";
  const status = unread ? "Done · Not viewed" : finished ? "Done" : a.status === "idle" ? "Idle" : LANES.find(lane => lane.key === a.status).title;
  return h_flex().id(`card-${a.address}`).w_full().min_w(0).flex_none().h(compact ? 44 : 53).px(compact ? 6 : 8).gap(8)
    .items_center().rounded(8).bg(a.focused ? t.selected : t.background)
    .border_1().border_color(a.focused ? t.accent : t.border)
    .hover(s => s.bg(a.focused ? t.selected : t.hover)).cursor_pointer()
    .accessibility_label([title, where, status, timingLabel].filter(Boolean).join(", "))
    .tooltip([title, where, status, timingLabel].filter(Boolean).join(" · "))
    .on_click((_event, cx) => {
      if (unread) acknowledge(a, cx);
      run("agent.focus", { terminal: a.address });
    })
    .child(badge(t, a))
    .child(v_flex().flex_1().min_w(0).gap(1)
      .child(div().truncate().text_size(compact ? 12 : 13).font_semibold().text_color(t.foreground).child(title))
      .child(div().truncate().text_size(11).text_color(t.muted).child(where)))
    .when(working, el => el.child(h_flex().h(19).px(5).rounded(5).flex_none().items_center()
      .bg(t.raised).text_color(t.working).text_size(11).font_semibold().child(detail)))
    .when(Boolean(finished), el => el.child(v_flex().h_full().py(5).flex_none().items_end()
      .when(unread, end => end.child(div().size(7).rounded_full().flex_none().bg(t.ansi2)))
      .child(div().flex_1())
      .child(div().text_size(10).text_color(t.muted).child(detail))));
}

function lanePanel(t, lane, entries, vertical, acknowledge) {
  return v_flex().min_w(0).rounded(10).bg(t.surface).border_1().border_color(t.border).overflow_hidden()
    .when(vertical, el => el.w_full().flex_none())
    .when(!vertical, el => el.h_full().flex_1())
    .child(h_flex().h(vertical ? 32 : 36).px(10).gap(7).flex_none().items_center()
      .border_b_1().border_color(t.border)
      .child(div().size(7).rounded_full().flex_none().bg(t[lane.key]))
      .child(div().flex_1().min_w(0).truncate().text_size(12).font_semibold().text_color(t.foreground).child(lane.title))
      .child(h_flex().h(18).min_w(19).px(5).flex_none().items_center().justify_center()
        .rounded_full().bg(t.raised).text_size(10).text_color(t.muted).child(String(entries.length))))
    .child(v_flex().id(`lane-${lane.key}`).p(6).gap(5)
      .when(!vertical, el => el.flex_1().min_h(0).overflow_y_scrollbar().mode("hover"))
      .children(entries.length ? entries.map(a => card(t, a, vertical, acknowledge)) : [
        div().px(4).py(vertical ? 3 : 7).text_size(11).text_color(t.muted).child(lane.empty),
      ]));
}

export default class AgentBoard extends View {
  init() {
    // Old cores can omit the change time; keep those confirmations for the
    // current uninterrupted completion without guessing a persisted identity.
    this.ackWithoutTime = new Set();
    this.pendingAcks = new Set();
    this.lastPane = null;
    const saved = shared(WORK_KEY);
    this.work = new Map(Array.isArray(saved) ? saved : []);
    this.savingWork = null;
    this.clock = null;
  }

  tickWhileWorking(cx, on) {
    if (!on) {
      this.clock?.cancel();
      this.clock = null;
    } else if (!this.clock) {
      this.clock = cx.timer.every(1000, next => {
        if (win()?.visible) next.notify();
        else {
          this.clock?.cancel();
          this.clock = null;
        }
      });
    }
  }

  saveWork(cx) {
    if (checking() || this.savingWork) return;
    this.savingWork = cx.timer.after(1, () => {
      this.savingWork = null;
      setShared(WORK_KEY, [...this.work].slice(-256));
    });
  }

  acknowledge(a, cx) {
    if (a.finished.key === null) {
      this.ackWithoutTime.add(a.address);
      cx.notify();
    } else {
      const saved = readAcks();
      if (!saved.includes(a.finished.key)) setShared(ACK_KEY, [...saved, a.finished.key].slice(-256));
    }
  }

  onEnteredPane(a, cx) {
    const { key } = a.finished;
    if (key === null) {
      this.ackWithoutTime.add(a.address);
    } else {
      this.pendingAcks.add(key);
      cx.timer.after(1, next => {
        try { this.acknowledge(a, next); }
        finally { this.pendingAcks.delete(key); }
      });
    }
  }

  render(cx) {
    const t = theme();
    const pane = focused()?.pane;
    // Initial draw and overlays don't count as entering a different pane.
    const entered = pane && this.lastPane && pane !== this.lastPane ? pane : null;
    if (pane) this.lastPane = pane;
    const vertical = props()?.orientation === "vertical";
    const byAddress = new Map(terminals().map(terminal => [terminal.address, terminal]));
    const acks = new Set(readAcks());
    const groups = { blocked: [], working: [], done: [] };
    const completionsWithoutTime = new Set();
    let timingChanged = false;
    let needsClock = false;
    const now = Date.now();
    for (const agent of agents()) {
      const terminal = byAddress.get(agent.address);
      const finished = completion(agent, terminal);
      const previous = this.work.get(agent.address) ?? null;
      const timing = trackWork(previous, agent, terminal, finished);
      if (timing !== previous) {
        timingChanged = true;
        this.work.delete(agent.address);
        if (timing) this.work.set(agent.address, timing);
      }
      if (finished?.key === null) completionsWithoutTime.add(agent.address);
      const unread = finished !== null && (finished.key === null
        ? !this.ackWithoutTime.has(agent.address)
        : !acks.has(finished.key) && !this.pendingAcks.has(finished.key));
      const elapsed = timing?.state === "working"
        ? (timing.worked ?? 0) + Math.max(0, now - timing.at)
        : null;
      if (elapsed !== null) needsClock = true;
      const entry = { ...agent, finished, unread, elapsed, worked: timing?.worked ?? null };
      if (unread && entered && agent.pane === entered) {
        this.onEnteredPane(entry, cx);
        entry.unread = false;
      }
      groups[agent.status === "idle" ? "done" : agent.status]?.push(entry);
    }
    if (timingChanged) {
      while (this.work.size > 256) this.work.delete(this.work.keys().next().value);
      this.saveWork(cx);
    }
    this.tickWhileWorking(cx, needsClock && win()?.visible);
    for (const address of this.ackWithoutTime) {
      if (!completionsWithoutTime.has(address)) this.ackWithoutTime.delete(address);
    }
    for (const lane of LANES) {
      groups[lane.key].sort(lane.key === "done" ? newestCompletionFirst : byPriority);
    }
    if (!checking()) setAgentOrder(LANES.flatMap(lane => groups[lane.key].map(a => a.address)));

    return v_flex().size_full().min_h(0).gap(7).px(2).pb(4)
      .child(h_flex().h(22).px(2).items_center().flex_none()
        .child(div().text_size(14).font_semibold().text_color(t.foreground).child("Agent Board")))
      .child((vertical
        ? v_flex().id("agent-board-scroll").overflow_y_scrollbar().mode("hover")
        : h_flex())
        .w_full().flex_1().min_h(0).gap(8)
        .children(LANES.map(lane => lanePanel(t, lane, groups[lane.key], vertical,
          (agent, cx) => this.acknowledge(agent, cx)))));
  }
}
