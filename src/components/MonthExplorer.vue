<template>
	<section class="overview" aria-label="Monthly film counts" aria-describedby="month-hint">
		<button v-for="(month, index) in months" :key="index" class="month" type="button"
			aria-haspopup="dialog"
			@click="openMonth(index, $event)">
			<span class="caption">
				<strong>{{ monthName(index, 'short') }}</strong>
				<span v-if="partial && !month.total">No data</span>
				<span v-else>{{ month.total }}<span class="sr-only">{{ month.total === 1 ? ' film' : ' films' }}</span></span>
			</span>
			<span v-if="small" class="squares" aria-hidden="true" :style="{ '--first': month.firstColumn }">
				<span v-for="(day, i) in month.dates" :key="i" :data-day="i" :style="{ background: color(day) }"></span>
			</span>
		</button>
	</section>
	<p class="hint" id="month-hint">Choose a month to explore daily counts.</p>
	<dialog ref="dialog" aria-labelledby="month-title" aria-describedby="month-total" @click.self="dialog?.close()">
		<div class="sheet">
			<div class="heading">
				<div>
					<h3 id="month-title">{{ monthName(active) }} {{ selected.date.getFullYear() }}</h3>
					<span id="month-total">{{ filmCount(months[active].total, partial) }}{{ partial ? ' · Partial diary' : '' }}</span>
				</div>
				<button class="close" type="button" aria-label="Close month" @click="dialog?.close()">
					<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
						<path d="M4 4L16 16M16 4L4 16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
					</svg>
				</button>
			</div>
			<div class="weekdays" aria-hidden="true">
				<span v-for="day in ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']" :key="day">{{ day }}</span>
			</div>
			<div class="dates" role="radiogroup" aria-label="Watch dates" :style="{ '--first': months[active].firstColumn }">
				<label v-for="(day, i) in months[active].dates" :key="i"
					:style="{ background: color(day) }" :class="{ bright: day.shade >= 3 }">
					<input type="radio" name="watch-date" :value="i" v-model="selectedIndex"
						:aria-label="day.label" :autofocus="i === selectedIndex">
					<span aria-hidden="true">{{ i + 1 }}</span>
				</label>
			</div>
			<div class="details" aria-hidden="true">
				<strong>{{ selected.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) }}</strong>
				<span>{{ filmCount(selected.count, partial) }}</span>
			</div>
			<a v-if="selected.href" :href="selected.href" target="_blank" rel="noopener noreferrer"
				:aria-label="'View day on Letterboxd, ' + selected.label + ' (opens in a new tab)'">
				View day on Letterboxd
				<svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
					<path d="M2 10L10 2M2 2H10V10" fill="none" stroke="currentColor" stroke-width="1.5"/>
				</svg>
			</a>
		</div>
	</dialog>
</template>

<script setup lang="ts">
	import { computed, nextTick, ref } from 'vue'
	import { filmCount, groupMonths, type FilmDay } from '../utils/calendar'

	const props = defineProps<{ days: FilmDay[], partial: boolean, small: boolean }>()
	const months = computed(() => groupMonths(props.days))
	const active = ref(0)
	const selectedIndex = ref(0)
	const selected = computed(() => months.value[active.value].dates[selectedIndex.value])
	const dialog = ref<HTMLDialogElement>()
	const color = (day: FilmDay) => 'var(--accent-' + day.shade + ')'
	const monthName = (index: number, month: 'short' | 'long' = 'long') =>
		months.value[index].dates[0].date.toLocaleDateString('en-US', { month })

	async function openMonth(index: number, event: MouseEvent) {
		active.value = index
		// Tapping a specific square opens that date. The rest of the month is one large target.
		const day = (event.target as HTMLElement).dataset.day
		selectedIndex.value = day === undefined ? Math.max(0, months.value[index].dates.findIndex(d => d.count)) : Number(day)
		// Render the new title and selected day before the browser announces the dialog.
		await nextTick()
		dialog.value?.showModal()
	}
</script>

<style scoped>
	button {
		color: inherit;
		font: inherit;
		background: none;
		border: none;
		cursor: pointer;
		padding: 0;
		touch-action: manipulation;
	}
	button:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
	.overview {
		display: grid;
		margin: 0 var(--space);
		grid-template-columns: repeat(3, 1fr);
		align-items: start;
		gap: 14px clamp(14px, 4.5vw, 24px);
	}
	@media (min-width: 540px) {
		.overview { grid-template-columns: repeat(4, 1fr); }
	}
	@media (min-width: 740px) and (max-height: 540px) {
		.overview { grid-template-columns: repeat(6, 1fr); }
	}
	.month { min-width: 0; border-radius: 3px; -webkit-tap-highlight-color: transparent; }
	.month:active { opacity: 0.7; }
	.caption, .details, .heading {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.caption { font-size: 13px; margin-bottom: 6px; font-variant-numeric: tabular-nums; flex-wrap: wrap; gap: 2px; }
	.caption strong { color: #d2deea; font-weight: 600; }
	.squares, .weekdays, .dates {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 2px;
	}
	.squares > span { aspect-ratio: 1; border-radius: 18%; }
	.squares > :first-child, .dates > :first-child { grid-column: var(--first); }
	.hint { margin: 14px var(--space) 24px; font-size: 0.85rem; text-align: center; }
	@media (min-width: 800px) and (min-height: 541px), (min-width: 961px) {
		.overview { grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 5px; margin-bottom: 10px; }
		.month { border: 1px solid #495e6e; border-radius: 6px; padding: 6px 0; }
		.month:hover { background: var(--accent-0); border-color: var(--accent-5); }
		.caption { flex-direction: column; gap: 3px; margin: 0; }
		.hint { position: absolute; bottom: 0; left: 0; right: 0; margin: 0; }
	}
	dialog {
		border: none;
		padding: 0;
		margin: auto auto 0;
		width: min(100%, 480px);
		max-width: 100%;
		max-height: 95vh;
		max-height: 95dvh;
		border-radius: 20px 20px 0 0;
		color: var(--light);
		background: var(--dark);
		overscroll-behavior: contain;
	}
	dialog::backdrop { background: rgb(0 0 0 / 65%); }
	@media (min-width: 800px) and (min-height: 541px), (min-width: 961px) {
		dialog { margin: auto; border-radius: 20px; }
	}
	.sheet { padding: 20px 14px calc(16px + env(safe-area-inset-bottom)); }
	.heading { margin: 0 4px 16px; font-size: 14px; }
	h3 { font-size: 1.25rem; color: white; margin: 0 0 3px; }
	.close { display: grid; place-items: center; width: 44px; height: 44px; background: var(--accent-0); border-radius: 50%; }
	.weekdays { text-align: center; font-size: 13px; margin-bottom: 8px; }
	.dates { gap: 4px; }
	.dates label {
		position: relative;
		display: grid;
		place-items: center;
		border-radius: 8px;
		color: white;
		min-height: 44px;
		font-size: 15px;
	}
	.dates input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; margin: 0; cursor: pointer; }
	.dates label.bright { color: #07180d; font-weight: 600; }
	.dates label:has(:checked) { outline: 2px solid white; outline-offset: 1px; }
	.dates label:has(:focus-visible) { outline: 3px solid #78d6ff; outline-offset: 1px; z-index: 1; }
	.details { margin: 18px 4px 0; min-height: 28px; color: #edf3f8; }
	a { display: flex; min-height: 44px; justify-content: center; align-items: center; gap: 4px; color: var(--accent-5); margin-top: 8px; }
</style>
