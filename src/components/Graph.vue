<template>
	<p class="summary" v-if="loaded">
		<strong>{{ total }} {{ total === 1 ? 'film' : 'films' }} in {{ year }}{{ partial ? ' (partial)' : '' }}</strong>
		<span>Less <i v-for="n in 6" :key="n" :style="{background: 'var(--accent-' + (n-1) + ')'}"></i> More</span>
	</p>
	<div ref="calendar">
		<svg xmlns="http://www.w3.org/2000/svg" :viewBox="'0 -8 ' + (getWeekNumber(year, getDaysInTheYear(year)) * 6 + 5) + ' 49'" :aria-label="'Daily film counts for ' + year" class="graph">
			<text v-for="(month, index) in months" :key="month" :x="monthX(index)" y="-2" font-size="4" fill="currentColor">{{ month }}</text>
			<template v-if="loaded">
				<a v-for="day in getDaysInTheYear(year)"
					:key="day"
					:href="user.username ? getLink(year, day) : undefined"
					:aria-label="dayLabel(day)"
					target="_blank"
					rel="noreferrer noopener"
				>
					<rect  
						:transform="'translate('+((getWeekNumber(year, day)) * 6)+' '+(getWeekDay(year, day) * 6)+')'" 
						:fill="'var(--accent-'+Math.ceil(filmsWatchedOn(year, day) / scale)+')'"
						v-tippy="{ content: dayLabel(day) }"
						width="5" height="5"
					/>
				</a>
			</template>
			<template v-else>
				<rect v-for="day in getDaysInTheYear(year)"
					:key="day"
					:transform="'translate('+((getWeekNumber(year, day)) * 6)+' '+(getWeekDay(year, day) * 6)+')'" 
					:fill="'var(--accent-0)'"
					v-tippy="{ content: '<b>0 films</b> watched on '+getDate(year, day).toLocaleDateString() }"
					width="5" height="5"
				/>
			</template>
		</svg>
	</div>
	<p id="scroll-prompt">
		Scroll
		<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24" class="icon">
			<path d="M28 4l-1.4 1.4 5.6 5.6H0v2h32.2l-5.6 5.6L28 20l8-8z"/>
		</svg>
	</p>
</template>

<script setup lang="ts">
	import { computed, ref, watch } from 'vue'
	import { useUserStore } from '../store/user';
	import { getDate, getWeekDay, getWeekNumber, getDaysInTheYear } from '../utils/date'

	// Cant move to own file see: https://github.com/vuejs/vue-next/issues/4294
	type GraphProps = {
		year: number,
		partial: boolean,
		films: Record<string, Record<string, number>>,
	}
	const props = defineProps<GraphProps>()
	const user = useUserStore()

	const calendar = ref<HTMLDivElement>()
	watch([() => props.films, () => props.year], () => {
		const el = calendar.value
		if (el) el.scrollLeft = props.partial ? el.scrollWidth : 0
	}, { flush: 'post' })

	const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
	const monthX = (month: number) => {
		const day = 1 + (Date.UTC(props.year, month, 1) - Date.UTC(props.year, 0, 1)) / 86400000
		return getWeekNumber(props.year, day) * 6
	}
	const loaded = computed(() => Object.keys(props.films).length > 0)
	const counts = computed(() => Object.values(props.films[props.year] ?? {}))
	const total = computed(() => counts.value.reduce((sum, count) => sum + count, 0))
	const scale = computed(() => Math.max(1, ...counts.value) / 5)

	const filmsWatchedOn = (year: number, day: number) => {
		const date = getDate(year, day)
		return props.films[year]?.[(date.getMonth() + 1) + '/' + date.getDate()] ?? 0
	}

	const dayLabel = (day: number) => {
		const count = filmsWatchedOn(props.year, day)
		const date = getDate(props.year, day).toLocaleDateString()
		if (props.partial && !count) return 'No data for ' + date
		return count + (count === 1 ? ' film' : ' films') + ' watched on ' + date
	}

	const getLink = (year: number, day:number) => {
		const date = getDate(year, day);
		return `https://letterboxd.com/${user.username}/diary/films/for/${date.getFullYear()}/${(date.getMonth() + 1).toString().padStart(2, '0')}/${(date.getDate()).toString().padStart(2, '0')}/`
	}
</script>

<style scoped>
	.summary, .summary span { display: flex; align-items: center; gap: 4px; }
	.summary { justify-content: space-between; margin: 0 var(--space) 18px; flex-wrap: wrap; }
	.summary span { font-size: 13px; }
	.summary i { width: 12px; height: 12px; border-radius: 2px; }
	svg.graph
	{
		width: 100%;
		min-width: 800px;
		box-sizing: border-box;
		padding: 0 var(--space) var(--space);
	}
	
	svg.graph a, svg.graph rect
	{
		outline: none;
	}

	div
	{
		width: 100%;
		overflow: scroll;

		-ms-overflow-style: none;  /* IE and Edge */
		scrollbar-width: none;  /* Firefox */
	}

	/* Chrome, Safari and Opera */
	div::-webkit-scrollbar
	{
		display: none;
	}

	div::before, div::after
	{
		content: "";
		display: block;
		position: fixed;
		top: 0;
		right: 0;
		bottom: 0;

		width: var(--space);
		pointer-events: none;
		background: linear-gradient(to right,
		rgba(25, 30, 37, 0.000) 0%,
		rgba(25, 30, 37, 0.013) 9.6%,
		rgba(25, 30, 37, 0.049) 18.1%,
		rgba(25, 30, 37, 0.104) 25.6%,
		rgba(25, 30, 37, 0.175) 32.3%,
		rgba(25, 30, 37, 0.259) 38.4%,
		rgba(25, 30, 37, 0.352) 44.0%,
		rgba(25, 30, 37, 0.450) 49.3%,
		rgba(25, 30, 37, 0.550) 54.4%,
		rgba(25, 30, 37, 0.648) 59.6%,
		rgba(25, 30, 37, 0.741) 65.0%,
		rgba(25, 30, 37, 0.825) 70.6%,
		rgba(25, 30, 37, 0.896) 76.8%,
		rgba(25, 30, 37, 0.951) 83.7%,
		rgba(25, 30, 37, 0.987) 91.3%,
		rgba(25, 30, 37, 1.000) 100%);
	}

	div::before
	{
		left: 0;
		right: unset;
		background: linear-gradient(to left,
		rgba(25, 30, 37, 0.000) 0%,
		rgba(25, 30, 37, 0.013) 9.6%,
		rgba(25, 30, 37, 0.049) 18.1%,
		rgba(25, 30, 37, 0.104) 25.6%,
		rgba(25, 30, 37, 0.175) 32.3%,
		rgba(25, 30, 37, 0.259) 38.4%,
		rgba(25, 30, 37, 0.352) 44.0%,
		rgba(25, 30, 37, 0.450) 49.3%,
		rgba(25, 30, 37, 0.550) 54.4%,
		rgba(25, 30, 37, 0.648) 59.6%,
		rgba(25, 30, 37, 0.741) 65.0%,
		rgba(25, 30, 37, 0.825) 70.6%,
		rgba(25, 30, 37, 0.896) 76.8%,
		rgba(25, 30, 37, 0.951) 83.7%,
		rgba(25, 30, 37, 0.987) 91.3%,
		rgba(25, 30, 37, 1.000) 100%);
	}

	#scroll-prompt
	{
		display: none;
		margin: 0 var(--space);
		opacity: 0.4;
		user-select: none;

		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		line-height: 1rem;
		text-align: right;
	}

	svg.icon
	{
		fill: var(--light);
		height: 1rem;
		margin-left: 1ch;
		transform: translateY(3px);
	}

	@media screen and (max-width: 795px)
	{
		#scroll-prompt
		{
			display: block;
		}
	}
</style>