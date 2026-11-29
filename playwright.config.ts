import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
 testDir:'./tests/e2e',fullyParallel:true,forbidOnly:!!process.env.CI,retries:process.env.CI?1:0,workers:2,reporter:[['list'],['html',{open:'never'}]],
 use:{baseURL:process.env.TEST_BASE_URL||'http://localhost:3000',trace:'retain-on-failure',launchOptions:process.env.PLAYWRIGHT_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH}:{}},
 projects:[{name:'desktop-chromium',use:{...devices['Desktop Chrome']}},{name:'mobile-chromium',use:{...devices['Pixel 5']}}],
 webServer:process.env.TEST_BASE_URL?undefined:{command:'npm run start',url:'http://localhost:3000',reuseExistingServer:!process.env.CI},
})
