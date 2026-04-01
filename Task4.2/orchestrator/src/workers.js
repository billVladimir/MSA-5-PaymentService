const { Variables } = require("camunda-external-task-client-js");

function registerWorkers(client) {
  client.subscribe("create-payment", async ({ task, taskService }) => {
    const paymentId = task.variables.get("paymentId");
    const amount = task.variables.get("amount");
    const clientId = task.variables.get("clientId");
    console.log(
      `[CREATE_PAYMENT] paymentId=${paymentId}, amount=${amount}, client=${clientId}`,
    );

    const vars = new Variables();
    vars.set("paymentStatus", "CREATED");
    await taskService.complete(task, vars);
  });

  client.subscribe("debit-funds", async ({ task, taskService }) => {
    const paymentId = task.variables.get("paymentId");
    const amount = task.variables.get("amount");
    const forceDebitFail = task.variables.get("forceDebitFail");
    const success = !forceDebitFail;

    console.log(
      `[DEBIT_FUNDS] paymentId=${paymentId}, amount=${amount}, success=${success}`,
    );

    const vars = new Variables();
    vars.set("debitSuccess", success);
    vars.set("paymentStatus", success ? "FUNDS_DEBITED" : "DEBIT_FAILED");
    await taskService.complete(task, vars);
  });

  client.subscribe("fraud-check", async ({ task, taskService }) => {
    const paymentId = task.variables.get("paymentId");
    const fraudScenario = task.variables.get("fraudScenario") || "approved";
    console.log(
      `[FRAUD_CHECK] paymentId=${paymentId}, scenario=${fraudScenario}`,
    );

    const vars = new Variables();
    vars.set("fraudResult", fraudScenario);
    vars.set("paymentStatus", "FRAUD_CHECK_COMPLETE");
    await taskService.complete(task, vars);
  });

  client.subscribe("transfer-funds", async ({ task, taskService }) => {
    const paymentId = task.variables.get("paymentId");
    const merchantId = task.variables.get("merchantId");
    console.log(
      `[TRANSFER_FUNDS] paymentId=${paymentId}, merchant=${merchantId}`,
    );

    const vars = new Variables();
    vars.set("paymentStatus", "FUNDS_TRANSFERRED");
    await taskService.complete(task, vars);
  });

  client.subscribe("refund-funds", async ({ task, taskService }) => {
    const paymentId = task.variables.get("paymentId");
    console.log(
      `[REFUND_FUNDS] paymentId=${paymentId} - returning funds to client`,
    );

    const vars = new Variables();
    vars.set("paymentStatus", "REFUNDED");
    await taskService.complete(task, vars);
  });

  client.subscribe("cancel-payment", async ({ task, taskService }) => {
    const paymentId = task.variables.get("paymentId");
    console.log(`[CANCEL_PAYMENT] paymentId=${paymentId} - payment cancelled`);

    const vars = new Variables();
    vars.set("paymentStatus", "CANCELLED");
    await taskService.complete(task, vars);
  });

  client.subscribe("notify-client-success", async ({ task, taskService }) => {
    const paymentId = task.variables.get("paymentId");
    console.log(`[NOTIFY_CLIENT] paymentId=${paymentId} - payment successful`);
    await taskService.complete(task);
  });

  client.subscribe("notify-client-error", async ({ task, taskService }) => {
    const paymentId = task.variables.get("paymentId");
    console.log(
      `[NOTIFY_CLIENT] paymentId=${paymentId} - payment failed (debit error)`,
    );
    await taskService.complete(task);
  });

  client.subscribe("notify-client-rejection", async ({ task, taskService }) => {
    const paymentId = task.variables.get("paymentId");
    console.log(
      `[NOTIFY_CLIENT] paymentId=${paymentId} - payment rejected (fraud)`,
    );
    await taskService.complete(task);
  });

  client.subscribe("notify-security", async ({ task, taskService }) => {
    const paymentId = task.variables.get("paymentId");
    console.log(
      `[NOTIFY_SECURITY] paymentId=${paymentId} - suspicious transaction alert`,
    );
    await taskService.complete(task);
  });
}

module.exports = { registerWorkers };
