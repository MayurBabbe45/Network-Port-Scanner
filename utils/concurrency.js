// utils/concurrency.js
// Simple pool that limits concurrent tasks
function createPool(limit = 200) {
  let active = 0;
  const queue = [];

  function run(fn) {
    return new Promise((resolve, reject) => {
      const task = async () => {
        active++;
        try {
          const r = await fn();
          resolve(r);
        } catch (err) {
          reject(err);
        } finally {
          active--;
          if (queue.length > 0) {
            const next = queue.shift();
            next();
          }
        }
      };

      if (active < limit) {
        task();
      } else {
        queue.push(task);
      }
    });
  }

  return { run };
}

module.exports = { createPool };

