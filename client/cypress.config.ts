import { defineConfig } from 'cypress';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export default defineConfig({
  e2e: {
    baseUrl: 'http://localhost:5173',
    supportFile: false,
    specPattern: 'cypress/e2e/**/*.cy.{js,jsx,ts,tsx}',
    video: false,
    setupNodeEvents(on) {
      on('task', {
        'db:reset': async () => {
          try {
            await execAsync('npm run db:reset --prefix server', {
              cwd: process.cwd(),
            });
            return true;
          } catch (error) {
            console.error('db:reset failed:', error);
            throw error;
          }
        },
        'db:init-test-fixtures': async () => {
          try {
            await execAsync(
              'NODE_ENV=test npx tsx server/src/database/test-fixtures.ts',
              { cwd: process.cwd() }
            );
            return { customerId: 'c-test-cy', orderId: 'PED-9999' };
          } catch (error) {
            console.error('init-test-fixtures failed:', error);
            throw error;
          }
        },
      });
    },
  },
});
