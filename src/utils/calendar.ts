export type FilmDay = {
	date: Date
	count: number
	shade: number
	label: string
	href?: string
}

const fullDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'full' })

export function filmCount(count: number, partial: boolean) {
	if (partial && !count) {
		return 'No data'
	}
	return count + (count === 1 ? ' film' : ' films')
}

export function dayLabel(date: Date, count: number, partial: boolean) {
	return fullDate.format(date) + ', ' + filmCount(count, partial)
}

// A month starts on the weekday of its first date, including leap years.
export function groupMonths(days: FilmDay[]) {
	const months: FilmDay[][] = Array.from({ length: 12 }, () => [])
	for (const day of days) {
		months[day.date.getMonth()].push(day)
	}
	return months.map(dates => ({
		dates,
		total: dates.reduce((sum, day) => sum + day.count, 0),
		firstColumn: dates[0].date.getDay() + 1
	}))
}
