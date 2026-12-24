import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function prerender() {
  console.log('Starting SSG Prerenderer...');
  const app = express();
  const distPath = path.join(__dirname, 'dist');
  
  app.use(express.static(distPath));
  
  // SPA Fallback
  app.get(/^(.*)$/, (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });

  const server = app.listen(0, async () => {
    const port = server.address().port;
    console.log(`Local server running on port ${port}...`);
    
    const browser = await puppeteer.launch({ headless: 'new' });
    const page = await browser.newPage();
    
    // Disable requests for external analytics/fonts to speed it up
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      if (['image', 'stylesheet', 'font'].includes(req.resourceType())) {
        req.abort();
      } else {
        req.continue();
      }
    });

    try {
      console.log('Prerendering / (Homepage)...');
      await page.goto(`http://localhost:${port}/`, { waitUntil: 'domcontentloaded' });
      
      // Wait for any React animations or suspense to settle
      await new Promise(r => setTimeout(r, 4000));
      
      let html = await page.content();
      
      // Clean up injected scripts from Vite PWA or Dev tools if any
      html = html.replace(/<script[^>]*vite-plugin-pwa[^>]*><\/script>/g, '');
      
      fs.writeFileSync(path.join(distPath, 'index.html'), html);
      console.log('Successfully wrote pre-rendered index.html');
      
    } catch (e) {
      console.error('Error during prerendering:', e);
    } finally {
      await browser.close();
      server.close();
    }
  });
}

prerender();
