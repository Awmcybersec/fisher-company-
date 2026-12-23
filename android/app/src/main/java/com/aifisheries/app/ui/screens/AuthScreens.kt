package com.aifisheries.app.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.aifisheries.app.R
import com.aifisheries.app.data.model.RegisterRequest
import com.aifisheries.app.data.model.AdminClaimRequest
import com.aifisheries.app.data.model.UserRole
import com.aifisheries.app.ui.theme.DeepOcean
import com.aifisheries.app.ui.theme.OceanBlue
import com.aifisheries.app.ui.theme.SurfaceMist

@Composable
fun BrandLogoImage(modifier: Modifier = Modifier) {
    // Renders the exact uploaded company logo without redesigning or distorting proportions
    Image(
        painter = painterResource(id = R.drawable.brand_logo),
        contentDescription = "AI Fisheries Sales & Buyer Matching Logo",
        contentScale = ContentScale.Fit,
        modifier = modifier,
    )
}

@Composable
fun SplashScreen(isSomali: Boolean) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(SurfaceMist)
            .padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        BrandLogoImage(modifier = Modifier.size(180.dp))
        Spacer(modifier = Modifier.height(16.dp))
        Text(
            text = if (isSomali) "Suuqa Kalluunka ee Soomaaliya" else "Somalia Fisheries Marketplace",
            style = MaterialTheme.typography.titleMedium,
            color = DeepOcean,
            fontWeight = FontWeight.SemiBold,
        )
    }
}

@Composable
fun LoginScreen(
    isSomali: Boolean,
    errorMsg: String,
    onToggleLanguage: () -> Unit,
    onLogin: (String, String) -> Unit,
    onGoRegister: () -> Unit,
) {
    var identifier by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
            TextButton(onClick = onToggleLanguage) {
                Text(if (isSomali) "English" else "Soomaali", color = OceanBlue)
            }
        }
        BrandLogoImage(modifier = Modifier.size(130.dp))
        Spacer(modifier = Modifier.height(12.dp))
        Text(
            text = if (isSomali) "Ku soo dhowow" else "Welcome back",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
            color = DeepOcean,
        )
        Spacer(modifier = Modifier.height(20.dp))
        OutlinedTextField(
            value = identifier,
            onValueChange = { identifier = it },
            label = { Text(if (isSomali) "Telefoon ama Email" else "Phone or Email") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
        )
        Spacer(modifier = Modifier.height(12.dp))
        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            label = { Text(if (isSomali) "Furaha Sirta" else "Password") },
            visualTransformation = PasswordVisualTransformation(),
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
        )
        if (errorMsg.isNotBlank()) {
            Spacer(modifier = Modifier.height(10.dp))
            Text(text = errorMsg, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
        }
        Spacer(modifier = Modifier.height(20.dp))
        Button(
            onClick = { onLogin(identifier.trim(), password) },
            colors = ButtonDefaults.buttonColors(containerColor = DeepOcean),
            modifier = Modifier.fillMaxWidth().height(50.dp),
        ) {
            Text(if (isSomali) "Gal" else "Sign In")
        }
        Spacer(modifier = Modifier.height(12.dp))
        OutlinedButton(
            onClick = onGoRegister,
            modifier = Modifier.fillMaxWidth().height(48.dp),
        ) {
            Text(if (isSomali) "Samee akoon cusub" else "Create New Account")
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RegisterScreen(
    isSomali: Boolean,
    errorMsg: String,
    onBack: () -> Unit,
    onRegister: (RegisterRequest) -> Unit,
) {
    val allowedRoles = listOf(
        UserRole.FISHERMAN,
        UserRole.SUPPLIER,
        UserRole.TRADER,
        UserRole.BUYER,
        UserRole.RESTAURANT_HOTEL,
    )
    var fullName by remember { mutableStateOf("") }
    var businessName by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var location by remember { mutableStateOf("Mogadishu") }
    var selectedRole by remember { mutableStateOf(UserRole.BUYER) }
    var roleExpanded by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        TextButton(onClick = onBack) { Text(if (isSomali) "â† Dib" else "â† Back") }
        Text(
            text = if (isSomali) "Is diiwaangeli" else "Register Account",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
            color = DeepOcean,
        )
        ExposedDropdownMenuBox(expanded = roleExpanded, onExpandedChange = { roleExpanded = it }) {
            OutlinedTextField(
                value = selectedRole.label(isSomali),
                onValueChange = {},
                readOnly = true,
                label = { Text(if (isSomali) "Nooca Akoonka" else "Account Role") },
                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = roleExpanded) },
                modifier = Modifier.fillMaxWidth().menuAnchor(),
            )
            ExposedDropdownMenu(expanded = roleExpanded, onDismissRequest = { roleExpanded = false }) {
                allowedRoles.forEach { role ->
                    DropdownMenuItem(
                        text = { Text(role.label(isSomali)) },
                        onClick = {
                            selectedRole = role
                            roleExpanded = false
                        },
                    )
                }
            }
        }
        OutlinedTextField(value = fullName, onValueChange = { fullName = it }, label = { Text(if (isSomali) "Magaca Buuxa" else "Full Name") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = businessName, onValueChange = { businessName = it }, label = { Text(if (isSomali) "Magaca Ganacsiga" else "Business Name") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = phone, onValueChange = { phone = it }, label = { Text(if (isSomali) "Telefoon (+252...)" else "Phone (+252...)") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = email, onValueChange = { email = it }, label = { Text("Email") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = location, onValueChange = { location = it }, label = { Text(if (isSomali) "Dekedda / Magaalada" else "Port / City") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(value = password, onValueChange = { password = it }, label = { Text(if (isSomali) "Furaha Sirta (min 6)" else "Password (min 6)") }, visualTransformation = PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth())
        if (errorMsg.isNotBlank()) {
            Text(text = errorMsg, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
        }
        Button(
            onClick = {
                onRegister(
                    RegisterRequest(
                        fullName = fullName.trim(),
                        email = email.trim(),
                        phone = phone.trim(),
                        password = password,
                        role = selectedRole,
                        businessName = businessName.trim().ifBlank { fullName.trim() },
                        location = location.trim().ifBlank { "Mogadishu" },
                    )
                )
            },
            colors = ButtonDefaults.buttonColors(containerColor = OceanBlue),
            modifier = Modifier.fillMaxWidth().height(50.dp),
        ) {
            Text(if (isSomali) "Is diiwaangeli" else "Create Account")
        }
    }
}

@Composable
fun AdminSetupScreen(
    isSomali: Boolean,
    errorMsg: String,
    onBack: () -> Unit,
    onClaim: (AdminClaimRequest) -> Unit,
) {
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        BrandLogoImage(modifier = Modifier.size(120.dp))

        Text(
            text = if (isSomali) "Samee Akoonka Maamulaha" else "Administrator Setup",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
            color = DeepOcean,
        )

        Text(
            text = if (isSomali)
                "Samee akoonkaaga rasmiga ah ee maamulka AI Fisheries."
            else
                "Create your official AI Fisheries administrator account.",
            style = MaterialTheme.typography.bodyMedium,
        )

        OutlinedTextField(
            value = fullName,
            onValueChange = { fullName = it },
            label = { Text(if (isSomali) "Magaca Buuxa" else "Full Name") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
        )

        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Email") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
        )

        OutlinedTextField(
            value = phone,
            onValueChange = { phone = it },
            label = { Text(if (isSomali) "Telefoon" else "Phone") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
        )

        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            label = { Text(if (isSomali) "Password (ugu yaraan 8)" else "Password (minimum 8)") },
            visualTransformation = PasswordVisualTransformation(),
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
        )

        if (errorMsg.isNotBlank()) {
            Text(
                text = errorMsg,
                color = MaterialTheme.colorScheme.error,
                style = MaterialTheme.typography.bodySmall,
            )
        }

        Button(
            onClick = {
                onClaim(
                    AdminClaimRequest(
                        fullName = fullName.trim(),
                        email = email.trim(),
                        phone = phone.trim(),
                        password = password,
                    )
                )
            },
            enabled = fullName.isNotBlank() &&
                email.contains("@") &&
                phone.isNotBlank() &&
                password.length >= 8,
            colors = ButtonDefaults.buttonColors(containerColor = DeepOcean),
            modifier = Modifier.fillMaxWidth().height(50.dp),
        ) {
            Text(if (isSomali) "Samee Akoonka Admin" else "Create Admin Account")
        }

        TextButton(onClick = onBack) {
            Text(if (isSomali) "Dib ugu noqo Login" else "Back to Login")
        }
    }
}
