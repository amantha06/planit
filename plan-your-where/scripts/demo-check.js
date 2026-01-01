#!/usr/bin/env node

/**
 * Demo Checks Script - Validates that the demo won't break
 * Run with: npm run demo:check
 */

const AI_BACKEND_URL = process.env.VITE_AI_BACKEND_URL || "http://localhost:8000";
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

// Colors for console output
const colors = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  dim: "\x1b[2m",
};

function log(status, message) {
  const statusIcon = {
    pass: `${colors.green}✓${colors.reset}`,
    fail: `${colors.red}✗${colors.reset}`,
    warn: `${colors.yellow}⚠${colors.reset}`,
    info: `${colors.blue}ℹ${colors.reset}`,
  };
  console.log(`  ${statusIcon[status]} ${message}`);
}

function header(title) {
  console.log(`\n${colors.blue}${title}${colors.reset}`);
  console.log(colors.dim + "─".repeat(40) + colors.reset);
}

async function checkEndpoint(url, name) {
  try {
    const response = await fetch(url, { 
      method: "GET",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(5000),
    });
    
    if (response.ok) {
      log("pass", `${name}: ${response.status}`);
      return true;
    } else {
      log("fail", `${name}: ${response.status} ${response.statusText}`);
      return false;
    }
  } catch (error) {
    log("fail", `${name}: ${error.message}`);
    return false;
  }
}

async function checkEndpointWithData(url, name, validateFn) {
  try {
    const response = await fetch(url, { 
      method: "GET",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(5000),
    });
    
    if (!response.ok) {
      log("fail", `${name}: ${response.status}`);
      return false;
    }
    
    const data = await response.json();
    
    if (validateFn && !validateFn(data)) {
      log("warn", `${name}: Response validation failed`);
      return false;
    }
    
    log("pass", `${name}: OK`);
    return true;
  } catch (error) {
    log("fail", `${name}: ${error.message}`);
    return false;
  }
}

async function runChecks() {
  console.log("\n" + colors.blue + "╔══════════════════════════════════════╗" + colors.reset);
  console.log(colors.blue + "║       PlanIt Demo Checks             ║" + colors.reset);
  console.log(colors.blue + "╚══════════════════════════════════════╝" + colors.reset);
  
  let allPassed = true;
  const results = {
    backend: [],
    demo: [],
    data: [],
  };

  // 1. Backend Health Checks
  header("Backend Health");
  
  const healthCheck = await checkEndpoint(`${AI_BACKEND_URL}/health`, "Health endpoint");
  results.backend.push(healthCheck);
  
  const readyCheck = await checkEndpoint(`${AI_BACKEND_URL}/ready`, "Ready endpoint");
  results.backend.push(readyCheck);
  
  const adminCheck = await checkEndpoint(`${AI_BACKEND_URL}/admin/status`, "Admin status");
  results.backend.push(adminCheck);

  // 2. Demo Endpoints
  header("Demo Endpoints");
  
  const bootstrapCheck = await checkEndpointWithData(
    `${AI_BACKEND_URL}/demo/bootstrap`,
    "Demo bootstrap",
    (data) => data.users && data.users.length > 0
  );
  results.demo.push(bootstrapCheck);
  
  const overlapsCheck = await checkEndpointWithData(
    `${AI_BACKEND_URL}/demo/overlaps`,
    "Demo overlaps",
    (data) => data.overlaps && data.overlaps.length > 0
  );
  results.demo.push(overlapsCheck);
  
  const predictionsCheck = await checkEndpointWithData(
    `${AI_BACKEND_URL}/demo/predictions`,
    "Demo predictions",
    (data) => data.predictions && data.predictions.length > 0
  );
  results.demo.push(predictionsCheck);
  
  const notificationsCheck = await checkEndpointWithData(
    `${AI_BACKEND_URL}/demo/notifications`,
    "Demo notifications",
    (data) => Array.isArray(data.notifications)
  );
  results.demo.push(notificationsCheck);

  // 3. Data Validation
  header("Data Validation");
  
  try {
    const bootstrapResponse = await fetch(`${AI_BACKEND_URL}/demo/bootstrap`);
    const bootstrapData = await bootstrapResponse.json();
    
    // Check required data exists
    const hasUsers = bootstrapData.users && bootstrapData.users.length >= 1;
    log(hasUsers ? "pass" : "fail", `Users: ${bootstrapData.users?.length || 0}`);
    results.data.push(hasUsers);
    
    const hasCircles = bootstrapData.circles && bootstrapData.circles.length >= 1;
    log(hasCircles ? "pass" : "fail", `Circles: ${bootstrapData.circles?.length || 0}`);
    results.data.push(hasCircles);
    
    const hasTrips = bootstrapData.trips && bootstrapData.trips.length >= 1;
    log(hasTrips ? "pass" : "fail", `Trips: ${bootstrapData.trips?.length || 0}`);
    results.data.push(hasTrips);
    
    const hasEvents = bootstrapData.events && bootstrapData.events.length >= 1;
    log(hasEvents ? "pass" : "fail", `Events: ${bootstrapData.events?.length || 0}`);
    results.data.push(hasEvents);
    
    const hasPredictions = bootstrapData.predictions && bootstrapData.predictions.length >= 1;
    log(hasPredictions ? "pass" : "fail", `Predictions: ${bootstrapData.predictions?.length || 0}`);
    results.data.push(hasPredictions);
    
    const hasLocations = bootstrapData.locations && bootstrapData.locations.length >= 1;
    log(hasLocations ? "pass" : "fail", `Locations: ${bootstrapData.locations?.length || 0}`);
    results.data.push(hasLocations);
    
    // Check demo user ID exists
    const hasDemoUserId = bootstrapData.demo_user_id;
    log(hasDemoUserId ? "pass" : "fail", `Demo user ID: ${hasDemoUserId ? "set" : "missing"}`);
    results.data.push(!!hasDemoUserId);
    
  } catch (error) {
    log("fail", `Data validation error: ${error.message}`);
    results.data.push(false);
  }

  // 4. Summary
  header("Summary");
  
  const backendPassed = results.backend.filter(Boolean).length;
  const demoPassed = results.demo.filter(Boolean).length;
  const dataPassed = results.data.filter(Boolean).length;
  
  const totalPassed = backendPassed + demoPassed + dataPassed;
  const totalChecks = results.backend.length + results.demo.length + results.data.length;
  
  console.log(`\n  Backend:  ${backendPassed}/${results.backend.length} passed`);
  console.log(`  Demo:     ${demoPassed}/${results.demo.length} passed`);
  console.log(`  Data:     ${dataPassed}/${results.data.length} passed`);
  console.log(`  ${colors.dim}─────────────────${colors.reset}`);
  console.log(`  Total:    ${totalPassed}/${totalChecks} passed\n`);
  
  if (totalPassed === totalChecks) {
    console.log(colors.green + "  ✓ All checks passed! Demo is ready." + colors.reset);
    process.exit(0);
  } else if (totalPassed >= totalChecks * 0.7) {
    console.log(colors.yellow + "  ⚠ Some checks failed. Demo may work with issues." + colors.reset);
    process.exit(1);
  } else {
    console.log(colors.red + "  ✗ Many checks failed. Demo will likely break." + colors.reset);
    process.exit(1);
  }
}

// Run checks
runChecks().catch((error) => {
  console.error(colors.red + "\nFatal error:" + colors.reset, error.message);
  process.exit(1);
});

