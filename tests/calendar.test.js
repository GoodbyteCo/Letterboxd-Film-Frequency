const test = require('node:test')
const assert = require('node:assert/strict')
const { groupMonths } = require('../src/utils/calendar.ts')
const { getDaysInTheYear, getDate } = require('../src/utils/date.ts')

for (const year of [2024, 2026]) {
	test('mobile overview preserves each day and weekday in ' + year, () => {
		const days = Array.from({ length: getDaysInTheYear(year) }, (_, i) => ({
			date: getDate(year, i + 1), count: i % 4, shade: 0, label: ''
		}))
		const months = groupMonths(days)
		assert.equal(months.length, 12)
		assert.deepEqual(months.flatMap(m => m.dates), days)
		for (const [index, month] of months.entries()) {
			assert.equal(month.firstColumn, new Date(year, index, 1).getDay() + 1)
			assert.equal(month.dates.length, new Date(year, index + 1, 0).getDate())
			assert.equal(month.total, days.filter(day => day.date.getMonth() === index).reduce((sum, day) => sum + day.count, 0))
		}
	})
}
