const fs = require('fs');

function toBase64(file) {
  return fs.readFileSync('public/fonts/' + file).toString('base64');
}

const normal = toBase64('samsungsharpsans.otf');
const medium = toBase64('samsungsharpsans-medium.otf');
const bold = toBase64('samsungsharpsans-bold.otf');

let css = fs.readFileSync('src/styles.css', 'utf8');

// Replace the old @font-face rules
css = css.replace(/@font-face\s*\{[^}]+\}/g, '');

const newFonts = `
@font-face {
  font-family: 'Samsung Sharp Sans';
  src: url('data:font/opentype;base64,${normal}') format('opentype');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: 'Samsung Sharp Sans';
  src: url('data:font/opentype;base64,${medium}') format('opentype');
  font-weight: 500;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: 'Samsung Sharp Sans';
  src: url('data:font/opentype;base64,${bold}') format('opentype');
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}
`;

css = css.replace('@import "tw-animate-css";', '@import "tw-animate-css";\n' + newFonts);

fs.writeFileSync('src/styles.css', css);
console.log('Fonts encoded successfully.');
