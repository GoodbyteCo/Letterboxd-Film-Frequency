<template>
	<footer>
		<p>
			<a href="./">Film Frequency</a> is a <a href="https://goodbyte.ca">Goodbyte</a> project. Read
			<a href="https://github.com/GoodbyteCo/Letterboxd-Film-Frequency">more about it on GitHub</a>.
		</p>
	</footer>
</template>

<script setup lang="ts"></script>

<style scoped>
	footer
	{
		padding: calc(2 * var(--space)) var(--space);
		opacity: 0.4;
		margin-top: auto;
	}

	p
	{
		margin: 0;
	}

	a
	{
		color: var(--accent-5);
		text-decoration: none;
		background-image: linear-gradient(var(--accent-5), var(--accent-5));
		background-size: 100% 1px;
		background-position: left bottom;
		background-repeat: no-repeat;
		text-shadow: 1px 1px var(--dark), -1px 1px var(--dark);
	}
	@media (max-width: 799px), (max-width: 960px) and (max-height: 540px) {
		footer { padding: 22px var(--space); opacity: 1; font-size: 0.85rem; line-height: 1.65; }
		a { color: #c4d5e5; background-image: linear-gradient(currentColor, currentColor); }
	}
</style>
