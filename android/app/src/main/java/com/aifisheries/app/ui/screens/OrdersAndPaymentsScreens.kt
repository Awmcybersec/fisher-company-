package com.aifisheries.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.aifisheries.app.data.api.FisheriesApi
import com.aifisheries.app.data.model.AdminReviewPaymentRequest
import com.aifisheries.app.data.model.AppSnapshot
import com.aifisheries.app.data.model.BusinessPaymentSettings
import com.aifisheries.app.data.model.OrderRecord
import com.aifisheries.app.data.model.OrderStatus
import com.aifisheries.app.data.model.OrderTransitionRequest
import com.aifisheries.app.data.model.PaymentAuditLog
import com.aifisheries.app.data.model.PaymentRecord
import com.aifisheries.app.data.model.PaymentStatus
import com.aifisheries.app.data.model.SubmitEvcPaymentRequest
import com.aifisheries.app.data.model.UserAccount
import com.aifisheries.app.data.model.UserRole
import com.aifisheries.app.data.model.formatMoney
import com.aifisheries.app.ui.theme.DeepOcean
import com.aifisheries.app.ui.theme.OceanBlue
import com.aifisheries.app.ui.theme.PureWhite
import kotlinx.coroutines.launch

@Composable
fun OrdersScreen(
    isSomali: Boolean,
    currentUser: UserAccount?,
    orders: List<OrderRecord>,
    api: FisheriesApi,
    onBack: () -> Unit,
    onSubmitPayment: (String) -> Unit,
    onStateUpdated: (AppSnapshot) -> Unit,
) {
    val scope = rememberCoroutineScope()
    var errorMsg by remember { mutableStateOf("") }

    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        TextButton(onClick = onBack) { Text(if (isSomali) "← Dib" else "← Back") }
        Text(if (isSomali) "Dalabyada" else "Orders", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, color = DeepOcean)
        if (errorMsg.isNotBlank()) Text(errorMsg, color = MaterialTheme.colorScheme.error)
        Spacer(modifier = Modifier.height(10.dp))
        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(orders, key = { it.id }) { ord ->
                Card(colors = CardDefaults.cardColors(containerColor = PureWhite), modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("${ord.orderRef} • ${ord.speciesSnapshot}", fontWeight = FontWeight.Bold, color = DeepOcean)
                        Text("${ord.quantityKg} kg • ${formatMoney(ord.totalPayable, ord.currency)}")
                        Text("Order: ${ord.status.name} | Payment: ${ord.paymentStatus.name}", style = MaterialTheme.typography.bodySmall)
                        if (ord.buyerId == currentUser?.id && ord.paymentStatus != PaymentStatus.VERIFIED) {
                            Button(onClick = { onSubmitPayment(ord.id) }, colors = ButtonDefaults.buttonColors(containerColor = OceanBlue)) {
                                Text(if (isSomali) "Gudbi EVC Plus" else "Submit EVC Reference")
                            }
                        }
                        if (ord.sellerId == currentUser?.id && ord.paymentStatus == PaymentStatus.VERIFIED && ord.status == OrderStatus.PAYMENT_VERIFIED) {
                            Button(onClick = {
                                scope.launch {
                                    runCatching { api.transitionOrder(ord.id, OrderTransitionRequest(OrderStatus.PROCESSING, "Packing catch")) }
                                        .onSuccess { if (it.ok && it.state != null) onStateUpdated(it.state) else errorMsg = it.error ?: "Blocked" }
                                        .onFailure { errorMsg = it.message ?: "Blocked" }
                                }
                            }) {
                                Text(if (isSomali) "Bilow Diyaarinta" else "Start Processing")
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun SubmitEvcPaymentScreen(
    isSomali: Boolean,
    order: OrderRecord?,
    settings: BusinessPaymentSettings,
    api: FisheriesApi,
    onBack: () -> Unit,
    onSubmitted: (AppSnapshot) -> Unit,
) {
    if (order == null) return
    val scope = rememberCoroutineScope()
    var senderPhone by remember { mutableStateOf("") }
    var txRef by remember { mutableStateOf("") }
    var amountSent by remember { mutableStateOf(order.totalPayable.toString()) }
    var errorMsg by remember { mutableStateOf("") }

    // Intentionally ZERO EVC PIN, OTP, or password input fields anywhere!
    Column(modifier = Modifier.fillMaxSize().padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        TextButton(onClick = onBack) { Text(if (isSomali) "← Dib" else "← Back") }
        Text(if (isSomali) "Xaqiijinta EVC Plus" else "Submit EVC Plus Payment", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, color = DeepOcean)
        Text("Send ${formatMoney(order.totalPayable, order.currency)} to: ${settings.evcReceivingNumber.ifBlank { "Configured by Admin" }}")
        Text(
            text = if (isSomali)
                "Marnaba ha gelin PIN-ka EVC, OTP, ama furaha sirta. Xaqiijintu waa mid gacanta ah."
            else
                "Never enter your EVC PIN, OTP, or password. Verification is performed manually by an admin.",
            color = DeepOcean,
            style = MaterialTheme.typography.bodySmall,
        )
        OutlinedTextField(value = senderPhone, onValueChange = { senderPhone = it }, label = { Text("Sender EVC Phone") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = txRef, onValueChange = { txRef = it }, label = { Text("Transaction ID (unique)") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = amountSent, onValueChange = { amountSent = it }, label = { Text("Amount Sent (${order.currency})") }, modifier = Modifier.fillMaxWidth())
        if (errorMsg.isNotBlank()) Text(errorMsg, color = MaterialTheme.colorScheme.error)
        Button(
            onClick = {
                errorMsg = ""
                val amt = amountSent.toDoubleOrNull() ?: 0.0
                scope.launch {
                    runCatching { api.submitEvcPayment(SubmitEvcPaymentRequest(order.id, senderPhone.trim(), txRef.trim(), amt)) }
                        .onSuccess { if (it.ok && it.state != null) onSubmitted(it.state) else errorMsg = it.error ?: "Failed" }
                        .onFailure { errorMsg = it.message ?: "Failed" }
                }
            },
            colors = ButtonDefaults.buttonColors(containerColor = DeepOcean),
            modifier = Modifier.fillMaxWidth().height(50.dp),
        ) {
            Text(if (isSomali) "Dir Xaqiijinta" else "Submit for Manual Admin Verification")
        }
    }
}

@Composable
fun AdminVerificationScreen(
    isSomali: Boolean,
    currentUser: UserAccount?,
    payments: List<PaymentRecord>,
    auditLogs: List<PaymentAuditLog>,
    api: FisheriesApi,
    onBack: () -> Unit,
    onStateUpdated: (AppSnapshot) -> Unit,
) {
    if (currentUser?.role != UserRole.ADMIN) {
        Column(modifier = Modifier.padding(24.dp)) {
            TextButton(onClick = onBack) { Text("← Back") }
            Text("Administrator access required.")
        }
        return
    }
    val scope = rememberCoroutineScope()
    var note by remember { mutableStateOf("") }
    var errorMsg by remember { mutableStateOf("") }
    val pending = payments.filter { it.status == PaymentStatus.PAYMENT_SUBMITTED || it.status == PaymentStatus.UNDER_VERIFICATION }

    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        TextButton(onClick = onBack) { Text(if (isSomali) "← Suuqa" else "← Marketplace") }
        Text(if (isSomali) "Xaqiijinta Lacagaha EVC" else "Admin Payment Verification", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, color = DeepOcean)
        OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text("Verification Note (required)") }, modifier = Modifier.fillMaxWidth())
        if (errorMsg.isNotBlank()) Text(errorMsg, color = MaterialTheme.colorScheme.error)
        Spacer(modifier = Modifier.height(10.dp))
        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(pending, key = { it.id }) { pay ->
                Card(colors = CardDefaults.cardColors(containerColor = PureWhite), modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("${pay.orderRef} • Ref: ${pay.txRef}", fontWeight = FontWeight.Bold, color = DeepOcean)
                        Text("Sent: ${formatMoney(pay.amountSent, pay.currency)} / Expected: ${formatMoney(pay.expectedAmount, pay.currency)}")
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = {
                                scope.launch {
                                    runCatching { api.adminReviewPayment(pay.id, AdminReviewPaymentRequest(PaymentStatus.VERIFIED, note.trim())) }
                                        .onSuccess { if (it.ok && it.state != null) { note = ""; onStateUpdated(it.state) } else errorMsg = it.error ?: "Failed" }
                                        .onFailure { errorMsg = it.message ?: "Failed" }
                                }
                            }) { Text("Verify") }
                            OutlinedButton(onClick = {
                                scope.launch {
                                    runCatching { api.adminReviewPayment(pay.id, AdminReviewPaymentRequest(PaymentStatus.REJECTED, note.trim())) }
                                        .onSuccess { if (it.ok && it.state != null) { note = ""; onStateUpdated(it.state) } else errorMsg = it.error ?: "Failed" }
                                        .onFailure { errorMsg = it.message ?: "Failed" }
                                }
                            }) { Text("Reject") }
                        }
                    }
                }
            }
            item {
                Spacer(modifier = Modifier.height(12.dp))
                Text("Immutable Audit Log (${auditLogs.size})", fontWeight = FontWeight.Bold, color = DeepOcean)
            }
            items(auditLogs, key = { it.id }) { entry ->
                Text("${entry.orderRef} • ${entry.txRef}: ${entry.prevStatus.name} → ${entry.nextStatus.name} (${entry.adminName})", style = MaterialTheme.typography.bodySmall)
            }
        }
    }
}
