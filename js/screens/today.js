// 오늘(홈): 이번 주 띠 · 오늘 아침 카드 · 오늘 술자리 카드 · 음주 기록 카드 · 작은 타일 · 백업 알림
import * as R from '../rules.js';
import { esc, fmtMD } from '../format.js';
import { weekStripHtml, exportBackup } from './shared.js';
import { mountRecord } from './recordCard.js';
import { mountMorning } from './morningCard.js';

// 기록 카드에서 고른 날짜(같은 날 안에서만 유지)
const view = { date: null, forToday: null };

export function weekLine(d, ev) {
  const s = d.settings;
  if (!ev.goal) return '';
  const rem = R.weekRemaining(ev);
  let t = `음주일 ${ev.drinkDays}/${ev.goal.weeklyDrinkDaysMax} · 남은 여유 ${rem.days}일`;
  if (ev.goal.weeklyTotalG != null) t += ` · 총량 ${totalPair(ev.totalG, ev.goal.weeklyTotalG, s.unit)}`;
  if (ev.heavy) t += ` · 과음 ${ev.heavy}`;
  return t;
}

// "소주 4/14잔"
export function totalPair(cur, max, unit) {
  const U = R.UNITS[unit] || R.UNITS.soju;
  return `${U.pre}${R.fmtNum(R.toDisplay(cur, unit))}/${R.fmtNum(R.toDisplay(max, unit))}${U.suf}`;
}

// 머리말 둘째 줄: "시작 11/21 · 12일째 · 연말(12/31)까지 29일"
export function projectLine(s, today) {
  const p = R.projectDays(s, today);
  if (!p) return '';
  if (!p.started) return `${fmtMD(s.startDate)} 시작 · ${-p.dayNo + 1}일 남음`;
  let t = `시작 ${fmtMD(s.startDate)} · ${p.dayNo}일째`;
  if (p.toTarget != null) {
    const name = s.targetDate.slice(5) === '12-31' ? '연말' : '목표일';
    t += p.toTarget >= 0 ? ` · ${name}(${fmtMD(s.targetDate)})까지 ${p.toTarget}일` : ` · ${name}(${fmtMD(s.targetDate)}) 지남`;
  }
  return t;
}

export function goalText(g) {
  if (!g) return '목표 없음';
  return `주 ${g.weeklyDrinkDaysMax}회 이하`;
}

export function render(root, d, ctx) {
  const s = d.settings;
  const u = s.unit;
  const ws = R.weekStartOf(d.today, R.wsoOf(s));
  const ev = R.weekEval(d.days, d.goals, ws, s, d.today);
  const goal = ev.goal;
  // v1.5 띠의 계획 표시는 그날 상한 계획(day.plan)이 있는지로 본다
  const planned = R.plannedDates(d.days, ws);
  if (view.forToday !== d.today || !view.date) { view.date = R.defaultEntryDate(d.now, d.days, s); view.forToday = d.today; }
  const todayDay = d.days[d.today];
  const plan = todayDay && todayDay.plan;
  const dryToday = goal && (goal.dryWeekdays || []).includes(R.weekdayIdx(d.today));
  const streak = R.soberStreak(d.days, s, d.today);
  const best = R.bestSoberStreak(d.days, s);
  const gs = R.goalStreak(d.days, d.goals, s, d.today);
  const saved = R.savedVsBaseline(d.days, s, d.today);

  let savedTile;
  if (!saved) savedTile = `<div class="tile"><div class="k">시작 후 줄인 양</div><div class="v small-v">기준선 없음</div><a class="tiny link" href="#/settings">평소 음주량 적기</a></div>`;
  else if (saved.savedG >= 0) savedTile = `<div class="tile"><div class="k">시작 후 줄인 양</div><div class="v">${esc(R.fmtCount(saved.savedG, u))}</div><div class="tiny">${esc(R.UNITS[u].label)} 기준</div></div>`;
  else savedTile = `<div class="tile"><div class="k">기준선과 비교</div><div class="v">${esc(R.fmtCount(-saved.savedG, u))} 더</div><div class="tiny">기준보다 더 마심</div></div>`;

  root.innerHTML = `
    <div class="page">
      <div class="top-row">
        <div><div class="h1">절주노트</div><div class="sub">${esc(projectLine(s, d.today) || `이번 주 목표 ${goalText(goal)}`)}</div></div>
        <a class="icon-btn gear" href="#/settings" aria-label="설정">⚙</a>
      </div>
      ${R.backupDue(s, d.today) ? `<div class="band"><span>마지막 백업 후 7일이 지났어요</span><button type="button" data-act="backup">지금 내보내기</button></div>` : ''}
      <div class="card week-card">
        ${weekStripHtml(d, ws, planned)}
        <div class="week-line">${esc(weekLine(d, ev))}</div>
      </div>
      <div data-el="morning"></div>
      <div class="card today-plan">
        ${plan ? `<div class="row center"><div><div class="label-strong">오늘 술자리</div>
            <div class="plan-text">오늘 상한 ${esc(R.fmtCount(plan.limitG, u))}${plan.homeBy ? ` · ${esc(plan.homeBy)} 귀가` : ''}${plan.altNonAlc ? ' · 무알콜 교대' : ''}</div></div>
            <a class="btn small outline" href="#/plan/${d.today}">고치기</a></div>`
          : `<a class="btn outline" href="#/plan/${d.today}">술자리 전: 상한 정하기</a>`}
        ${dryToday ? '<div class="tiny">오늘은 금주 요일</div>' : ''}
      </div>
      <div data-el="record"></div>
      <div class="tiles">
        <div class="tile"><div class="k">안 마신 날 연속</div><div class="v">${streak}일</div><div class="tiny">최고 ${best}일</div></div>
        <div class="tile"><div class="k">목표 달성</div><div class="v">${gs.current}주 연속</div><div class="tiny">최고 ${gs.best}주</div></div>
        ${savedTile}
      </div>
      <div class="page-bottom-space"></div>
    </div>`;

  mountMorning(root.querySelector('[data-el="morning"]'), d, ctx, {
    date: d.today,
    isToday: true,
    onRecordYesterday: async () => {
      view.date = R.addDays(d.today, -1);
      await ctx.refresh();
      const r = document.querySelector('[data-el="record"]');
      if (r) r.scrollIntoView({ block: 'start', behavior: 'smooth' });
    },
  });

  mountRecord(root.querySelector('[data-el="record"]'), d, ctx, {
    date: view.date,
    onDate: (nd) => { if (nd > d.today) return; view.date = nd; ctx.refresh(); },
  });

  const b = root.querySelector('[data-act="backup"]');
  if (b) b.addEventListener('click', async () => { if (await exportBackup(d.today)) ctx.refresh(); });
}
