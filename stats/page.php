<?php require __DIR__ . '/head.php'; ?>
  <body>
    <main class="stats">
      <header class="stats-top">
        <h1>Downloads</h1>
        <a class="button dark" href="?format=csv" download>Save as a table (.csv)</a>
      </header>
      <dl class="stats-totals">
        <div><dt>All downloads</dt><dd><?= number_format(array_sum($days)) ?></dd></div>
        <div><dt>Last <?= RECENT_DAYS ?> days</dt><dd><?= number_format(array_sum($recentDays)) ?></dd></div>
        <div><dt>Today</dt><dd><?= number_format(end($recentDays)) ?></dd></div>
      </dl>
      <section aria-labelledby="days-title">
        <h2 id="days-title">Each day</h2>
        <ol class="stats-days">
<?php foreach ($recentDays as $day => $number): ?>
          <li>
            <span class="stats-number"><?= $number ?: '' ?></span>
            <svg viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true"><rect y="<?= 100 - round(100 * $number / $most, 1) ?>" width="10" height="<?= round(100 * $number / $most, 1) ?>" /></svg>
            <time datetime="<?= $day ?>"><?= gmdate('j', strtotime($day)) ?><span> <?= gmdate('M', strtotime($day)) ?></span></time>
          </li>
<?php endforeach; ?>
        </ol>
      </section>
      <nav class="segmented" aria-label="Period">
        <a href="?"<?= $all ? '' : ' aria-current="true"' ?>>Last <?= RECENT_DAYS ?> days</a>
        <a href="?period=all"<?= $all ? ' aria-current="true"' : '' ?>>All time</a>
      </nav>
      <div class="stats-kinds">
<?php foreach (KINDS as $kind => $name): $totals = totalsOf($shown, $kind); ?>
        <section aria-labelledby="<?= $kind ?>-title">
          <h2 id="<?= $kind ?>-title"><?= $name ?></h2>
<?php if (!$totals): ?>
          <p>Nothing yet.</p>
<?php else: ?>
          <ul>
<?php foreach ($totals as $value => $number): ?>
            <li>
              <span<?= $kind === 'country' ? ' data-country' : '' ?>><?= text((string) $value) ?></span>
              <span><?= number_format($number) ?></span>
              <progress max="<?= max($totals) ?>" value="<?= $number ?>" aria-hidden="true"></progress>
            </li>
<?php endforeach; ?>
          </ul>
<?php endif; ?>
        </section>
<?php endforeach; ?>
      </div>
      <p class="stats-note">Counts presses of Download on the website, not downloads made straight from GitHub. Older downloads have no details. App versions without a name are for Mac. The country comes from the time zone of the computer. A day starts at midnight UTC, which is 8 am in Malaysia.</p>
    </main>
    <script src="stats.js"></script>
  </body>
</html>
