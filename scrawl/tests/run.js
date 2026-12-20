// Runs every logic test: node scrawl/tests/run.js
'use strict';
const fs = require('fs');
for (const f of fs.readdirSync(__dirname).filter((n) => n.endsWith('.test.js')).sort()) require('./' + f);
