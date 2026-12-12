<template>
	<section class="overview" aria-label="Monthly film counts">
		<button v-for="(month, index) in months" :key="index" class="month" type="button"
			:aria-label="monthName(index) + ', ' + filmCount(month.total)" aria-haspopup="dialog"
			@click="openMonth(index, $event)">
			<span class="caption">
				<strong>{{ monthName(index, 'short') }}</strong>
				<span>{{ partial && !month.total ? '–' : month.total }}</span>
			</span>
			<span class="squares" aria-hidden="true" :style="{ '--first': month.firstColumn }">
				<span v-for="(day, i) in month.dates" :key="i" :data-day="i" :style="{ background: color(day) }"></span>
			</span>
		</button>
	</section>
	<p class="hint">Tap a month to explore daily counts.</p>
	<dialog ref="dialog" aria-labelledby="month-title" @click.self="dialog?.close()">
		<div class="sheet">
			<div class="heading">
				<div>
					<h2 id="month-title">{{ monthName(active) }} {{ selected.date.getFullYear() }}</h2>
					<span>{{ filmCount(months[active].total) }}{{ partial ? ' · Partial diary' : '' }}</span>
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
			<div class="dates" :style="{ '--first': months[active].firstColumn }">
				<button v-for="(day, i) in months[active].dates" :key="i" type="button"
					:aria-label="day.label" :aria-pressed="i === selectedIndex"
					:style="{ background: color(day) }" :class="{ bright: day.shade >= 3 }"
					@click="selectedIndex = i">{{ i + 1 }}</button>
			</div>
			<div class="details" aria-live="polite">
				<strong>{{ selected.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) }}</strong>
				<span>{{ filmCount(selected.count) }}</span>
			</div>
			<a v-if="selected.href" :href="selected.href" target="_blank" rel="noopener noreferrer">View day on Letterboxd ↗</a>
		</div>
	</dialog>
</template>

<script setup lang="ts">
	import { computed, ref } from 'vue'
	import { groupMonths, type FilmDay } from '../utils/calendar'

	const props = defineProps<{ days: FilmDay[], partial: boolean }>()
	const months = computed(() => groupMonths(props.days))
	const active = ref(0)
	const selectedIndex = ref(0)
	const selected = computed(() => months.value[active.value].dates[selectedIndex.value])
	const dialog = ref<HTMLDialogElement>()
	const color = (day: FilmDay) => 'var(--accent-' + day.shade + ')'
	const monthName = (index: number, month: 'short' | 'long' = 'long') =>
		months.value[index].dates[0].date.toLocaleDateString('en-US', { month })
	const filmCount = (n: number) => props.partial && !n ? 'No data' : n + (n === 1 ? ' film' : ' films')

	function openMonth(index: number, event: MouseEvent) {
		active.value = index
		// Tapping a specific square opens that date. The rest of the month is one large target.
		const day = (event.target as HTMLElement).dataset.day
		selectedIndex.value = day === undefined ? Math.max(0, months.value[index].dates.findIndex(d => d.count)) : Number(day)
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
	.caption { font-size: 13px; margin-bottom: 6px; font-variant-numeric: tabular-nums; }
	.caption strong { color: #d2deea; font-weight: 600; }
	.squares, .weekdays, .dates {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 2px;
	}
	.squares > span { aspect-ratio: 1; border-radius: 18%; }
	.squares > :first-child, .dates > :first-child { grid-column: var(--first); }
	.hint { margin: 14px var(--space) 24px; font-size: 0.85rem; text-align: center; }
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
	.sheet { padding: 20px 14px calc(16px + env(safe-area-inset-bottom)); }
	.heading { margin: 0 4px 16px; font-size: 14px; }
	h2 { font-size: 1.25rem; color: white; margin: 0 0 3px; }
	.close { display: grid; place-items: center; width: 44px; height: 44px; background: var(--accent-0); border-radius: 50%; }
	.weekdays { text-align: center; font-size: 13px; margin-bottom: 8px; }
	.dates { gap: 4px; }
	.dates button { border-radius: 8px; color: white; min-height: 44px; font-size: 15px; }
	.dates button.bright { color: #07180d; font-weight: 600; }
	.dates button[aria-pressed=true] { outline: 2px solid white; outline-offset: 1px; }
	.details { margin: 18px 4px 0; min-height: 28px; color: #edf3f8; }
	a { display: grid; min-height: 44px; place-items: center; color: var(--accent-5); margin-top: 8px; }
</style>
