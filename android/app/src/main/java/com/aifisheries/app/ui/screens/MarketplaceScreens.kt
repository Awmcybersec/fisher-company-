package com.aifisheries.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.aifisheries.app.data.api.FisheriesApi
import com.aifisheries.app.data.model.AppSnapshot
import com.aifisheries.app.data.model.CreateOrderRequest
import com.aifisheries.app.data.model.DeliveryOption
import com.aifisheries.app.data.model.FishListing
import com.aifisheries.app.data.model.UserAccount
import com.aifisheries.app.data.model.UserRole
import com.aifisheries.app.data.model.calculateOrderTotal
import com.aifisheries.app.data.model.formatMoney
import com.aifisheries.app.ui.theme.DeepOcean
import com.aifisheries.app.ui.theme.OceanBlue
import com.aifisheries.app.ui.theme.PureWhite
import kotlinx.coroutines.launch

@Composable
fun MarketplaceScreen(
    isSomali: Boolean,
    currentUser: UserAccount?,
    listings: List<FishListing>,
    onToggleLanguage: () -> Unit,
    onOpenListing: (String) -> Unit,
    onOpenOrders: () -> Unit,
    onOpenAdminVerify: () -> Unit,
    onLogout: () -> Unit,
) {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            BrandLogoImage(modifier = Modifier.size(48.dp))
            Row {
                TextButton(onClick = onToggleLanguage) { Text(if (isSomali) "EN" else "SO") }
                TextButton(onClick = onOpenOrders) { Text(if (isSomali) "Dalabyada" else "Orders") }
                if (currentUser?.role == UserRole.ADMIN) {
                    TextButton(onClick = onOpenAdminVerify) { Text(if (isSomali) "EVC" else "Verify") }
                }
                TextButton(onClick = onLogout) { Text(if (isSomali) "Ka bax" else "Out") }
            }
        }
        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = if (isSomali) "Suuqa Kalluunka" else "Fish Marketplace",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
            color = DeepOcean,
        )
        Text(
            text = "${currentUser?.fullName ?: ""} • ${currentUser?.role?.label(isSomali) ?: ""}",
            style = MaterialTheme.typography.bodySmall,
        )
        Spacer(modifier = Modifier.height(12.dp))
        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(listings, key = { it.id }) { listing ->
                Card(
                    modifier = Modifier.fillMaxWidth().clickable { onOpenListing(listing.id) },
                    colors = CardDefaults.cardColors(containerColor = PureWhite),
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(listing.species, fontWeight = FontWeight.Bold, color = DeepOcean)
                        Text(listing.title, style = MaterialTheme.typography.bodySmall)
                        Spacer(modifier = Modifier.height(6.dp))
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("${formatMoney(listing.pricePerKg, listing.currency)}/kg", color = OceanBlue, fontWeight = FontWeight.SemiBold)
                            Text("${listing.quantityKg} kg • ${listing.location}", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ProductDetailScreen(
    isSomali: Boolean,
    listing: FishListing?,
    api: FisheriesApi,
    onBack: () -> Unit,
    onOrderCreated: (AppSnapshot) -> Unit,
) {
    if (listing == null) {
        Column(modifier = Modifier.padding(24.dp)) {
            TextButton(onClick = onBack) { Text("← Back") }
            Text("Product not found.")
        }
        return
    }
    val scope = rememberCoroutineScope()
    var qtyText by remember { mutableStateOf(listing.minOrderQtyKg.toInt().toString()) }
    var deliveryOption by remember { mutableStateOf(DeliveryOption.LOCAL_DELIVERY) }
    var note by remember { mutableStateOf("") }
    var errorMsg by remember { mutableStateOf("") }

    val qty = qtyText.toDoubleOrNull() ?: 0.0
    val (subtotal, deliveryFee, total) = calculateOrderTotal(
        pricePerKg = listing.pricePerKg,
        quantityKg = qty,
        deliveryFee = listing.deliveryFee,
        deliveryOption = deliveryOption,
    )

    Column(modifier = Modifier.fillMaxSize().padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        TextButton(onClick = onBack) { Text(if (isSomali) "← Dib" else "← Back") }
        Text(listing.species, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, color = DeepOcean)
        Text("${listing.location} • ${listing.quantityKg} kg available (min ${listing.minOrderQtyKg} kg)")
        Text("${formatMoney(listing.pricePerKg, listing.currency)} / kg", color = OceanBlue, fontWeight = FontWeight.Bold)

        OutlinedTextField(
            value = qtyText,
            onValueChange = { qtyText = it },
            label = { Text("Quantity (kg)") },
            modifier = Modifier.fillMaxWidth(),
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick = { deliveryOption = DeliveryOption.PICKUP }) {
                Text(if (deliveryOption == DeliveryOption.PICKUP) "✓ Pickup" else "Pickup")
            }
            OutlinedButton(onClick = { deliveryOption = DeliveryOption.LOCAL_DELIVERY }) {
                Text(if (deliveryOption == DeliveryOption.LOCAL_DELIVERY) "✓ Delivery" else "Delivery")
            }
        }
        OutlinedTextField(
            value = note,
            onValueChange = { note = it },
            label = { Text(if (isSomali) "Faahfaahinta gaarsiinta" else "Delivery Note") },
            modifier = Modifier.fillMaxWidth(),
        )
        Card(colors = CardDefaults.cardColors(containerColor = PureWhite), modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text("Subtotal: ${formatMoney(subtotal, listing.currency)}")
                Text("Delivery: ${formatMoney(deliveryFee, listing.currency)}")
                Text("Total Payable: ${formatMoney(total, listing.currency)}", fontWeight = FontWeight.Bold, color = DeepOcean)
            }
        }
        if (errorMsg.isNotBlank()) Text(errorMsg, color = MaterialTheme.colorScheme.error)
        Button(
            onClick = {
                errorMsg = ""
                scope.launch {
                    runCatching { api.createOrder(CreateOrderRequest(listing.id, qty, deliveryOption, note)) }
                        .onSuccess { res ->
                            if (res.ok && res.state != null) onOrderCreated(res.state)
                            else errorMsg = res.error ?: "Order failed"
                        }
                        .onFailure { errorMsg = it.message ?: "Order failed" }
                }
            },
            colors = ButtonDefaults.buttonColors(containerColor = DeepOcean),
            modifier = Modifier.fillMaxWidth().height(50.dp),
        ) {
            Text(if (isSomali) "Dalbo & U Gudub EVC Plus" else "Place Order & Pay via EVC Plus")
        }
    }
}
