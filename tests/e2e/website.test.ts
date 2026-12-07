// Verifies keyboard focus when the marketing site opens its race demo.
import { expect, test } from '@playwright/test';

test('given the race demo button has focus when Enter is pressed then focus moves to the video player', async ({
  page,
}) => {
  await page.route('https://www.youtube.com/embed/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>Demo player</title>' }),
  );
  await page.goto('http://127.0.0.1:4174/h2h-iracing/');

  const playDemo = page.getByRole('button', { name: 'Play demo' });
  await playDemo.focus();
  await page.keyboard.press('Enter');

  await expect(page.getByTitle('H2H iRacing demonstration')).toBeFocused();
});
