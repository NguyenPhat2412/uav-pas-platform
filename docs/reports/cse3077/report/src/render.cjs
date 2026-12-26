// Turns build/*.svg into ../figures/*.png with the Chromium that Playwright already installed.
const fs = require('fs'), path = require('path');
const {chromium} = require(path.resolve(process.env.PLAYWRIGHT || path.join(__dirname, '../../../../../customer/node_modules/playwright')));
(async () => {
    const b = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {});
    const dir = path.join(__dirname, 'build'), only = process.argv.slice(2);
    await Promise.all(fs.readdirSync(dir).filter(f => f.endsWith('.svg') && (!only.length || only.includes(f.slice(0, -4)))).map(async f => {
        const svg = fs.readFileSync(path.join(dir, f), 'utf8'), [, w, h] = svg.match(/width="(\d+)" height="(\d+(?:\.\d+)?)"/);
        const p = await b.newPage({viewport: {width: +w, height: Math.ceil(+h)}, deviceScaleFactor: 1.8});
        await p.setContent(`<body style="margin:0">${svg}</body>`);
        await p.screenshot({path: path.join(__dirname, '../figures', f.replace('.svg', '.png'))}); await p.close();
    }));
    await b.close();
})();
