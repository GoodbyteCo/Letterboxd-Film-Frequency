<template>
	<div v-if="loaded" class="summary">
		<h2 id="results" tabindex="-1">{{ summary }}</h2>
		<span aria-hidden="true">Less <i v-for="n in 6" :key="n" :style="{background: 'var(--accent-' + (n-1) + ')'}"></i> More</span>
	</div>
	<month-explorer v-if="loaded" :key="year" :days="days" :partial="partial" :small="small"/>
	<!-- The month explorer provides the same daily counts and links in both layouts. -->
	<svg v-if="!small" xmlns="http://www.w3.org/2000/svg" :viewBox="viewBox"
		aria-hidden="true" focusable="false" class="graph">
		<g v-if="!loaded">
			<text v-for="(month, index) in months" :key="month" :x="monthX(index)" y="-2" font-size="4" fill="currentColor">{{ month }}</text>
		</g>
		<a v-for="(day, index) in days" :key="index" :href="day.href" tabindex="-1"
			v-tippy="{ content: loaded ? day.label : '', trigger: 'mouseenter' }"
			target="_blank" rel="noreferrer noopener">
			<rect :x="getWeekNumber(year, index + 1) * 6" :y="day.date.getDay() * 6"
				:fill="'var(--accent-' + day.shade + ')'" width="5" height="5"/>
		</a>
	</svg>
</template>

<script setup lang="ts">
	import { computed } from 'vue'
	import MonthExplorer from './MonthExplorer.vue'
	import { useUserStore } from '../store/user'
	import { getDate, getWeekNumber, getDaysInTheYear } from '../utils/date'
	import { dayLabel, type FilmDay } from '../utils/calendar'

	type GraphProps = {
		year: number,
		partial: boolean,
		summary: string,
		small: boolean,
		films: Record<string, Record<string, number>>,
	}
	const props = defineProps<GraphProps>()
	const user = useUserStore()
	const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
	const monthX = (month: number) => {
		const day = 1 + (Date.UTC(props.year, month, 1) - Date.UTC(props.year, 0, 1)) / 86400000
		return getWeekNumber(props.year, day) * 6
	}
	const loaded = computed(() => Object.keys(props.films).length > 0)
	const viewBox = computed(() => {
		const width = getWeekNumber(props.year, days.value.length) * 6 + 5
		return loaded.value ? `0 0 ${width} 41` : `0 -8 ${width} 49`
	})
	const counts = computed(() => Object.values(props.films[props.year] ?? {}))
	const scale = computed(() => Math.max(1, ...counts.value) / 5)

	// Both layouts use the same local dates, color scale and public diary links.
	const days = computed<FilmDay[]>(() => Array.from({ length: getDaysInTheYear(props.year) }, (_, index) => {
		const date = getDate(props.year, index + 1)
		const month = date.getMonth() + 1
		const day = date.getDate()
		const count = props.films[props.year]?.[month + '/' + day] ?? 0
		const label = dayLabel(date, count, props.partial)
		const href = loaded.value && user.username
			? 'https://letterboxd.com/' + user.username + '/diary/films/for/' + props.year + '/'
				+ String(month).padStart(2, '0') + '/' + String(day).padStart(2, '0') + '/'
			: undefined
		return { date, count, shade: Math.ceil(count / scale.value), label, href }
	}))
</script>

<style scoped>
	.summary, .summary span { display: flex; align-items: center; gap: 4px; }
	.summary { justify-content: space-between; margin: 0 var(--space) 18px; flex-wrap: wrap; }
	.summary h2 { font-size: 1rem; margin: 0; }
	.summary span { font-size: 13px; }
	.summary i { width: 12px; height: 12px; border-radius: 2px; }
	svg.graph {
		width: 100%;
		box-sizing: border-box;
		padding: 0 var(--space) var(--space);
	}
	@media (max-width: 799px), (max-width: 960px) and (max-height: 540px) {
		.summary {
			border-top: 1px solid #34414c;
			padding-top: 18px;
			margin-bottom: 16px;
			gap: 8px;
		}
		.summary h2 { color: #eef4fa; }
		.summary span { gap: 3px; font-size: 12px; }
		.summary i { width: 10px; height: 10px; }
	}
</style>
