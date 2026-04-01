const express = require("express");
const { Client, logger } = require("camunda-external-task-client-js");
const fs = require("fs");
const path = require("path");
const { registerWorkers } = require("./workers");

const CAMUNDA_URL =
  process.env.CAMUNDA_URL || "http://camunda:8080/engine-rest";
const PORT = process.env.PORT || 3000;
const CUT_OFF_DURATION = process.env.CUT_OFF_DURATION || "PT2M";

const app = express();
app.use(express.json());

// Camunda External Task Client

const camundaClient = new Client({
  baseUrl: CAMUNDA_URL,
  use: logger,
  asyncResponseTimeout: 10000,
});

registerWorkers(camundaClient);

// BPMN Deployment

async function waitForCamunda() {
  const maxRetries = 30;
  for (let i = 0; i < maxRetries; i++) {
    try {
      const res = await fetch(`${CAMUNDA_URL}/engine`);
      if (res.ok) {
        console.log("Camunda engine is ready");
        return;
      }
    } catch {
      // engine not ready yet
    }
    console.log(`Waiting for Camunda... (${i + 1}/${maxRetries})`);
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error("Camunda engine did not start in time");
}

async function deployProcess() {
  const bpmnPath = path.join(__dirname, "../bpmn/payment-process.bpmn");
  const bpmnContent = fs.readFileSync(bpmnPath);

  const formData = new FormData();
  formData.append("deployment-name", "payment-process");
  formData.append("deploy-changed-only", "true");
  formData.append(
    "payment-process.bpmn",
    new Blob([bpmnContent], { type: "application/octet-stream" }),
    "payment-process.bpmn",
  );

  const res = await fetch(`${CAMUNDA_URL}/deployment/create`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Deployment failed: ${res.status} ${text}`);
  }

  const data = await res.json();
  console.log(`BPMN process deployed: ${data.id}`);
  return data;
}

// API

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/api/payments", async (req, res) => {
  const { amount, clientId, merchantId, fraudScenario, forceDebitFail } =
    req.body;
  const paymentId = `PAY-${Date.now()}`;

  try {
    const response = await fetch(
      `${CAMUNDA_URL}/process-definition/key/payment-process/start`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessKey: paymentId,
          variables: {
            paymentId: { value: paymentId, type: "String" },
            amount: { value: amount || 100, type: "Double" },
            clientId: { value: clientId || "client-1", type: "String" },
            merchantId: { value: merchantId || "merchant-1", type: "String" },
            fraudScenario: {
              value: fraudScenario || "approved",
              type: "String",
            },
            forceDebitFail: { value: !!forceDebitFail, type: "Boolean" },
            cutOffDuration: { value: CUT_OFF_DURATION, type: "String" },
          },
        }),
      },
    );

    if (!response.ok) {
      const text = await response.text();
      return res.status(500).json({ error: text });
    }

    const data = await response.json();
    res.json({ paymentId, processInstanceId: data.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/payments/:paymentId/review", async (req, res) => {
  const { paymentId } = req.params;
  const { result } = req.body;

  if (!["approved", "rejected"].includes(result)) {
    return res
      .status(400)
      .json({ error: 'result must be "approved" or "rejected"' });
  }

  try {
    const response = await fetch(`${CAMUNDA_URL}/message`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messageName: "ManualReviewResult",
        businessKey: paymentId,
        processVariables: {
          reviewResult: { value: result, type: "String" },
        },
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      return res.status(500).json({ error: text });
    }

    res.json({ paymentId, reviewResult: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Start

app.listen(PORT, async () => {
  console.log(`Payment Orchestrator listening on port ${PORT}`);
  try {
    await waitForCamunda();
    await deployProcess();
    console.log("Ready to process payments");
  } catch (err) {
    console.error("Startup error:", err.message);
    process.exit(1);
  }
});
