<template>
	<p class="summary" v-if="loaded">
		<strong>{{ total }} {{ total === 1 ? 'film' : 'films' }} in {{ year }}{{ partial ? ' (partial)' : '' }}</strong>
		<span>Less <i v-for="n in 6" :key="n" :style="{background: 'var(--accent-' + (n-1) + ')'}"></i> More</span>
	</p>
	<template v-if="small">
		<mobile-graph v-if="loaded" :key="year" :days="days" :partial="partial"/>
	</template>
	<svg v-else xmlns="http://www.w3.org/2000/svg" :viewBox="'0 -8 ' + (getWeekNumber(year, days.length) * 6 + 5) + ' 49'"
		:aria-label="'Daily film counts for ' + year" class="graph">
		<text v-for="(month, index) in months" :key="month" :x="monthX(index)" y="-2" font-size="4" fill="currentColor">{{ month }}</text>
		<a v-for="(day, index) in days" :key="index" :href="day.href" :aria-label="day.label"
			target="_blank" rel="noreferrer noopener">
			<rect :x="getWeekNumber(year, index + 1) * 6" :y="day.date.getDay() * 6"
				:fill="'var(--accent-' + day.shade + ')'" v-tippy="{ content: day.label }" width="5" height="5"/>
		</a>
	</svg>
</template>

<script setup lang="ts">
	import { computed, onUnmounted, ref } from 'vue'
	import MobileGraph from './MobileGraph.vue'
	import { useUserStore } from '../store/user'
	import { getDate, getWeekNumber, getDaysInTheYear } from '../utils/date'
	import type { FilmDay } from '../utils/calendar'

	type GraphProps = {
		year: number,
		partial: boolean,
		films: Record<string, Record<string, number>>,
	}
	const props = defineProps<GraphProps>()
	const user = useUserStore()
	const media = window.matchMedia('(max-width: 799px), (max-width: 960px) and (max-height: 540px)')
	const small = ref(media.matches)
	const resize = () => { small.value = media.matches }
	media.addEventListener('change', resize)
	onUnmounted(() => media.removeEventListener('change', resize))

	const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
	const monthX = (month: number) => {
		const day = 1 + (Date.UTC(props.year, month, 1) - Date.UTC(props.year, 0, 1)) / 86400000
		return getWeekNumber(props.year, day) * 6
	}
	const loaded = computed(() => Object.keys(props.films).length > 0)
	const counts = computed(() => Object.values(props.films[props.year] ?? {}))
	const total = computed(() => counts.value.reduce((sum, count) => sum + count, 0))
	const scale = computed(() => Math.max(1, ...counts.value) / 5)

	// Both layouts use the same local dates, color scale and public diary links.
	const days = computed<FilmDay[]>(() => Array.from({ length: getDaysInTheYear(props.year) }, (_, index) => {
		const date = getDate(props.year, index + 1)
		const month = date.getMonth() + 1
		const day = date.getDate()
		const count = props.films[props.year]?.[month + '/' + day] ?? 0
		const label = props.partial && !count ? 'No data for ' + date.toLocaleDateString()
			: count + (count === 1 ? ' film' : ' films') + ' watched on ' + date.toLocaleDateString()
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
		.summary strong { color: #eef4fa; }
		.summary span { gap: 3px; font-size: 12px; }
		.summary i { width: 10px; height: 10px; }
	}
</style>
