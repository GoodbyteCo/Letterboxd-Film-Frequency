export type FilmDay = {
	date: Date
	count: number
	shade: number
	label: string
	href?: string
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
