"""SmartFM pilot: analysis of the 8 real participants (no simulated data)."""
import csv, json, statistics as st
from collections import defaultdict
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

MODES = ['manual', 'suggested', 'automatic']
ALL = [f'P{i}' for i in range(1, 9)]
P = [p for p in ALL if p != 'P4']   # per-file CSV data (P4's CSV is his superseded first attempt)
# Per-level results recorded manually by the experimenter (P1 refinding; P4 repeat session, order manual>automatic>suggested)
MANUAL = {'P1': {'manual': dict(ref_found=6, ref_med_s=6.2), 'suggested': dict(ref_found=6, ref_med_s=6.7), 'automatic': dict(ref_found=6, ref_med_s=7.5)},
          'P4': {'manual': dict(save_med_s=12.2, filed=5, ref_found=6, ref_med_s=8.7), 'suggested': dict(save_med_s=4.7, filed=10, ref_found=6, ref_med_s=9.3),
                 'automatic': dict(save_med_s=2.3, filed=11, ref_found=6, ref_med_s=9.6)}}
def load(f):
    try: return list(csv.DictReader(open(f)))
    except FileNotFoundError: return None
SAVE = {p: load(f'{p}_save.csv') for p in ALL}
REF = {p: load(f'{p}_refind.csv') for p in ALL}     # P1 refind log was lost

def med(v): return st.median(v) if v else float('nan')
per = {}
for p in P:
    per[p] = {}
    for m in MODES:
        s = [r for r in SAVE[p] if r['mode'] == m]
        d = dict(save_med_s=med([int(r['time_ms'])/1000 for r in s]),
                 clicks=st.mean(int(r['clicks']) for r in s),
                 filed=sum(int(r['saved_matches_intended']) for r in s),
                 top1_correct=sum(int(r['pred_top1_correct']) for r in s))
        if m == 'suggested':
            d['ranks'] = [r['suggestion_rank_used'] for r in s]
        if REF[p]:
            rr = [r for r in REF[p] if r['mode'] == m]
            ok = [int(r['time_ms'])/1000 for r in rr if r['success'] == '1']
            d.update(ref_n=len(rr), ref_found=len(ok), ref_med_s=med(ok),
                     ref_wrong=st.mean(int(r['wrong_folders_entered']) for r in rr))
        per[p][m] = d

for p, modes in MANUAL.items():
    per.setdefault(p, {})
    for m, vals in modes.items():
        per[p].setdefault(m, {}).update(vals)
        per[p][m].setdefault('ref_n', 6)
PALL = ALL  # everyone has per-level save/refind data now (clicks & wrong-folder counts only where logged)
# aggregate across participants (participant-level medians)
agg = {}
for m in MODES:
    def col(k, who=PALL): return [per[p][m][k] for p in who if k in per[p][m] and per[p][m][k] == per[p][m][k]]
    rp = PALL
    agg[m] = dict(save_med_s=med(col('save_med_s')), clicks=st.mean(col('clicks')),
                  filed_total=sum(col('filed')), filed_n=12*len(PALL), clicks_n=len(col('clicks')), wrong_n=len(col('ref_wrong')),
                  ref_found=sum(col('ref_found', rp)), ref_n=sum(col('ref_n', rp)),
                  ref_med_s=med(col('ref_med_s', rp)), ref_wrong=st.mean(col('ref_wrong', rp)))

# refinding by where the file ended up
def where(r, mode):
    if r['saved_matches_intended'] == '1': return 'intended folder'
    sf = r['saved_folder']
    if mode == 'automatic': return 'misfiled by SmartFM'
    return 'misfiled by participant'
loc = defaultdict(lambda: [0, 0])
detail = []
for p in P:
    if not REF[p]: continue
    for r in REF[p]:
        k = where(r, r['mode']); loc[k][0] += int(r['success']); loc[k][1] += 1
        if r['saved_matches_intended'] == '0' or r['success'] == '0':
            detail.append((p, r['mode'], r['file'], r['saved_folder'], r['success'], r['gave_up'], r['timed_out'], int(r['time_ms'])/1000, r['wrong_folders_entered']))

# predictor accuracy in real use (top-1 vs intended, all save trials)
top1 = sum(int(r['pred_top1_correct']) for p in P for r in SAVE[p]); ntr = sum(len(SAVE[p]) for p in P)
in3 = sum(int(r['pred_in_top3']) for p in P for r in SAVE[p])
# suggestion use
sug = [r for p in P for r in SAVE[p] if r['mode'] == 'suggested']
use = defaultdict(int)
for r in sug: use[r['suggestion_rank_used'] or 'browsed'] += 1
wrong_top_recovered = [(p, r['file'], r['suggestion_rank_used'], r['saved_matches_intended']) for p in P for r in SAVE[p] if r['mode']=='suggested' and r['pred_top1_correct']=='0']
override_correct = [(p, r['file'], r['suggestion_rank_used'], r['saved_folder']) for p in P for r in SAVE[p] if r['mode']=='suggested' and r['pred_top1_correct']=='1' and r['suggestion_rank_used'] not in ('1',)]

out = dict(per=per, agg=agg, refind_by_location={k: v for k, v in loc.items()}, problem_refinds=detail,
           predictor_top1=f'{top1}/{ntr}', predictor_in_top3=f'{in3}/{ntr}', suggestion_use=dict(use),
           wrong_top=wrong_top_recovered, override_correct_top=override_correct)
json.dump(out, open('summary8.json', 'w'), indent=1, default=float)

# ---------------- figure: per-participant lines + mode medians ----------------
plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 8, 'axes.spines.top': False, 'axes.spines.right': False,
                     'axes.edgecolor': '#9c9c9c', 'xtick.color': '#333333', 'ytick.color': '#333333'})
LAB = ['Manual', 'Suggest', 'Auto']; x = np.arange(3)
panels = [('Save time (median, s)', 'save_med_s', ALL, None),
          ('Filed as intended (of 12)', 'filed', ALL, (0, 12.6)),
          ('Files refound (of 6)', 'ref_found', ALL, (0, 6.3)),
          ('Refind time (median, s)', 'ref_med_s', ALL, None)]
def figure(path, layout):
    rows, cols, size = layout
    fig, axes = plt.subplots(rows, cols, figsize=size); axes = np.array(axes).flatten()
    rs = np.random.default_rng(3)
    for ax, (title, key, who, ylim) in zip(axes, panels):
        for p in who:
            ys = [per[p][m][key] for m in MODES]
            jit = rs.uniform(-0.07, 0.07)
            ax.plot(x + jit, ys, color='#b9b9b9', linewidth=0.8, zorder=1)
            ax.scatter(x + jit, ys, s=14, color='#7d7d7d', edgecolor='white', linewidth=0.5, zorder=2)
        meds = [med([per[p][m][key] for p in who if per[p][m][key] == per[p][m][key]]) for m in MODES]
        ax.scatter(x, meds, s=150, marker='_', color='#257de0', linewidth=2.6, zorder=3)
        ax.set_title(title, fontsize=8, color='#222222', pad=4)
        ax.set_xticks(x); ax.set_xticklabels(LAB, fontsize=7.5); ax.set_xlim(-0.4, 2.4)
        ax.yaxis.grid(True, color='#ececec', linewidth=0.6); ax.set_axisbelow(True)
        ax.set_ylim(*(ylim or (0, None)))
    from matplotlib.lines import Line2D
    h = [Line2D([], [], color='#b9b9b9', marker='o', markerfacecolor='#7d7d7d', markeredgecolor='white', markersize=4, linewidth=0.8, label='One participant'),
         Line2D([], [], color='#257de0', marker='_', linestyle='none', markersize=12, markeredgewidth=2.6, label='Median across participants')]
    fig.legend(handles=h, loc='lower center', ncol=2, frameon=False, fontsize=7.5)
    fig.tight_layout(rect=(0, 0.08 if rows == 1 else 0.05, 1, 1), w_pad=1.0, h_pad=1.0)
    fig.savefig(path, dpi=300)
figure('/home/claude/paper/figs/results8.png', (1, 4, (7.0, 2.0)))
figure('/home/claude/paper/figs/results8.pdf', (1, 4, (7.0, 2.0)))
figure('/home/claude/paper/figs/results8_2x2.png', (2, 2, (3.4, 3.5)))
print(json.dumps({k: out[k] for k in ['agg', 'refind_by_location', 'predictor_top1', 'predictor_in_top3', 'suggestion_use', 'wrong_top', 'override_correct_top']}, indent=1, default=float))
for d in detail: print(d)

# ---------------- figure: refind success by where the file ended up ----------------
cats = [('In intended folder', 84, 86), ('Participant filed in\na parent folder', 15, 15),
        ('Participant filed in\nunrelated folder', 2, 2), ('SmartFM misfiled\n(Automatic)', 1, 5)]
for path, size in [('/home/claude/paper/figs/refind_by_location.pdf', (3.35, 1.75)), ('/home/claude/paper/figs/refind_by_location.png', (3.35, 1.75))]:
    fig, ax = plt.subplots(figsize=size)
    y = np.arange(len(cats))[::-1]
    pct = [100 * a / b for _, a, b in cats]
    ax.barh(y, pct, height=0.55, color=['#257de0', '#257de0', '#257de0', '#f47230'], edgecolor='white', linewidth=1.5)
    for yi, (lab, a, b), p_ in zip(y, cats, pct):
        ax.text(p_ + 2, yi, f'{a}/{b}', va='center', fontsize=7.5, color='#333333')
    ax.set_yticks(y); ax.set_yticklabels([c[0] for c in cats], fontsize=7.2)
    ax.set_xlim(0, 115); ax.set_xticks([0, 25, 50, 75, 100]); ax.set_xlabel('Files refound (%)', fontsize=7.5)
    ax.xaxis.grid(True, color='#ececec', linewidth=0.6); ax.set_axisbelow(True)
    fig.tight_layout(); fig.savefig(path, dpi=300)
