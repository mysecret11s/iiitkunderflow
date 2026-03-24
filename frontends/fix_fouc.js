const fs = require('fs');
const path = require('path');

const dir = __dirname;
const files = fs.readdirSync(dir).filter(f => f.endsWith('.html'));

let updated = 0;
for (const file of files) {
  const filePath = path.join(dir, file);
  let content = fs.readFileSync(filePath, 'utf-8');
  
  if (content.includes('<script src="https://cdn.tailwindcss.com"></script>')) {
    // Check if it's already in the head
    const headIndex = content.indexOf('</head>');
    const scriptIndex = content.indexOf('<script src="https://cdn.tailwindcss.com"></script>');
    
    if (scriptIndex > headIndex) {
      // Remove it from current location
      content = content.replace('<script src="https://cdn.tailwindcss.com"></script>', '');
      // Inject before </head>
      content = content.replace('</head>', '    <script src="https://cdn.tailwindcss.com"></script>\n</head>');
      fs.writeFileSync(filePath, content, 'utf-8');
      updated++;
    }
  }
}

console.log(`Fixed FOUC in ${updated} files.`);
