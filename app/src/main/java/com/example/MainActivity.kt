package com.example

import android.content.Context
import android.content.SharedPreferences
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.*
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.*

// --- DATA STRUCTURES ---
data class LevelData(
    val id: Int,
    val name: String,
    val theme: String, // "kids_room", "kitchen", "living_room", "garden", "secret_lab"
    val description: String,
    val gridSize: Int = 15,
    val floorColor: Color,
    val obstacles: List<GridPos>,
    val coins: List<GridPos>,
    val batteries: List<GridPos>,
    val cheese: GridPos
)

data class GridPos(val x: Int, val y: Int, var collected: Boolean = false)

data class ShopItem(
    val id: String,
    val name: String,
    val type: String, // "accessory", "light_color"
    val value: String, // "bowtie", "glasses", "crown", or hex colors
    val price: Int,
    var unlocked: Boolean
)

// --- PROGRAMMATIC RETRO AUDIO SYNTHESIS ---
object SoundEffects {
    private val scope = CoroutineScope(Dispatchers.Default)
    var isMuted = false

    fun playTone(freq: Double, durationMs: Int, volume: Float = 0.4f) {
        if (isMuted) return
        scope.launch {
            try {
                val sampleRate = 44100
                val numSamples = (durationMs / 1000.0 * sampleRate).toInt()
                val samples = DoubleArray(numSamples)
                val buffer = ShortArray(numSamples)
                for (i in 0 until numSamples) {
                    samples[i] = sin(2.0 * Math.PI * i / (sampleRate / freq))
                    val decay = 1.0 - (i.toDouble() / numSamples)
                    buffer[i] = (samples[i] * 32767.0 * volume * decay).toInt().toShort()
                }
                val audioTrack = AudioTrack.Builder()
                    .setAudioAttributes(AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_GAME)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build())
                    .setAudioFormat(AudioFormat.Builder()
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setSampleRate(sampleRate)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .build())
                    .setBufferSizeInBytes(buffer.size * 2)
                    .setTransferMode(AudioTrack.MODE_STATIC)
                    .build()
                audioTrack.write(buffer, 0, buffer.size)
                audioTrack.play()
                Thread.sleep(durationMs.toLong())
                audioTrack.stop()
                audioTrack.release()
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun playCoin() {
        playTone(587.33, 100) // D5
        scope.launch {
            delay(80)
            playTone(880.0, 150) // A5
        }
    }

    fun playBattery() {
        playTone(261.63, 120) // C4
        scope.launch {
            delay(100)
            playTone(523.25, 150) // C5
        }
    }

    fun playCorrect() {
        playTone(523.25, 80) // C5
        scope.launch {
            delay(80)
            playTone(659.25, 80) // E5
            delay(80)
            playTone(783.99, 80) // G5
            delay(80)
            playTone(1046.50, 200) // C6
        }
    }

    fun playIncorrect() {
        playTone(180.0, 300, 0.6f) // Low buzz
    }

    fun playDizzy() {
        scope.launch {
            for (i in 0 until 5) {
                playTone(320.0 + (if (i % 2 == 0) 50.0 else -50.0), 80)
                delay(80)
            }
        }
    }

    fun playClick() {
        playTone(800.0, 40, 0.2f)
    }
}

class MainActivity : ComponentActivity() {
    private lateinit var sharedPreferences: SharedPreferences

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        sharedPreferences = getSharedPreferences("chipmouse_prefs", Context.MODE_PRIVATE)

        setContent {
            ChipMouseApp(sharedPreferences)
        }
    }
}

@Composable
fun ChipMouseApp(sharedPreferences: SharedPreferences) {
    var screen by remember { mutableStateOf("menu") } // "menu", "levels", "game", "shop", "about"
    
    // Core game stats persisted in SharedPreferences
    var totalCoins by remember { 
        mutableStateOf(sharedPreferences.getInt("coins", 10)) 
    }
    var highestUnlockedLevel by remember { 
        mutableStateOf(sharedPreferences.getInt("unlocked_level", 1)) 
    }
    var activeAccessory by remember { 
        mutableStateOf(sharedPreferences.getString("active_accessory", "none") ?: "none") 
    }
    var activeLightColor by remember { 
        mutableStateOf(sharedPreferences.getString("active_light", "#10B981") ?: "#10B981") 
    }
    var difficulty by remember { 
        mutableStateOf(sharedPreferences.getString("difficulty", "easy") ?: "easy") 
    }
    var isMuted by remember { 
        mutableStateOf(sharedPreferences.getBoolean("is_muted", false)) 
    }

    // Level data representation
    val stages = remember {
        listOf(
            LevelData(
                id = 1,
                name = "Bolalar Xonasi 🧸",
                theme = "kids_room",
                description = "Sichqonchaga pishloqni topishga yordam bering! Yo'lda batareya yig'ishni unutmang.",
                floorColor = Color(0xFFFDF6EC),
                obstacles = listOf(
                    GridPos(3, 3), GridPos(3, 4), GridPos(7, 7),
                    GridPos(11, 10), GridPos(10, 10), GridPos(5, 11)
                ),
                coins = listOf(
                    GridPos(2, 2), GridPos(5, 3), GridPos(9, 5),
                    GridPos(12, 2), GridPos(12, 8), GridPos(7, 12), GridPos(2, 10)
                ),
                batteries = listOf(GridPos(8, 2), GridPos(3, 9)),
                cheese = GridPos(13, 12)
            ),
            LevelData(
                id = 2,
                name = "Shirin Oshxona 🧀",
                theme = "kitchen",
                description = "Oshxonada pishloq hidi kelyapti! Oshxona stoli oyoqlari atrofidan aylanib o'ting.",
                floorColor = Color(0xFFFFF3E0),
                obstacles = listOf(
                    GridPos(4, 3), GridPos(5, 3), GridPos(6, 3),
                    GridPos(4, 4), GridPos(5, 4), GridPos(6, 4),
                    GridPos(10, 10), GridPos(11, 10), GridPos(2, 9), GridPos(12, 3)
                ),
                coins = listOf(
                    GridPos(2, 2), GridPos(8, 2), GridPos(13, 2),
                    GridPos(2, 6), GridPos(8, 6), GridPos(13, 6),
                    GridPos(5, 8), GridPos(11, 12)
                ),
                batteries = listOf(GridPos(13, 5), GridPos(2, 12)),
                cheese = GridPos(8, 12)
            ),
            LevelData(
                id = 3,
                name = "Shinam Mehmonxona 🛋️",
                theme = "living_room",
                description = "Mehmonxona juda katta! Bu yerda batareyalar kam, quvvatni tejab harakat qiling.",
                floorColor = Color(0xFFE1F5FE),
                obstacles = listOf(
                    GridPos(2, 4), GridPos(3, 4), GridPos(4, 4), GridPos(5, 4), GridPos(6, 4),
                    GridPos(10, 5), GridPos(10, 6), GridPos(10, 7), GridPos(10, 8),
                    GridPos(4, 10), GridPos(12, 11)
                ),
                coins = listOf(
                    GridPos(1, 3), GridPos(8, 2), GridPos(13, 2),
                    GridPos(13, 9), GridPos(1, 13), GridPos(5, 13),
                    GridPos(8, 13), GridPos(7, 7), GridPos(5, 7)
                ),
                batteries = listOf(GridPos(8, 4), GridPos(1, 8), GridPos(13, 13)),
                cheese = GridPos(7, 10)
            ),
            LevelData(
                id = 4,
                name = "Yashil Bog'cha 🌸",
                theme = "garden",
                description = "Maysazor va chiroyli gullar orasidan pishloq qidiramiz! Gul tuvaklaridan ehtiyot bo'ling.",
                floorColor = Color(0xFFE8F5E9),
                obstacles = listOf(
                    GridPos(2, 2), GridPos(3, 2), GridPos(7, 4), GridPos(7, 5),
                    GridPos(12, 6), GridPos(12, 7), GridPos(4, 9), GridPos(5, 9),
                    GridPos(9, 11), GridPos(10, 11)
                ),
                coins = listOf(
                    GridPos(1, 5), GridPos(5, 1), GridPos(10, 1),
                    GridPos(14, 3), GridPos(14, 10), GridPos(2, 12),
                    GridPos(6, 12), GridPos(9, 7), GridPos(11, 14)
                ),
                batteries = listOf(GridPos(10, 4), GridPos(2, 7), GridPos(13, 12)),
                cheese = GridPos(13, 1)
            ),
            LevelData(
                id = 5,
                name = "Maxfiy Laboratoriya 🧪",
                theme = "secret_lab",
                description = "ChipMouse yaratilgan joy! Yuqori texnologiyali laboratoriya xonalari va burchaklari.",
                floorColor = Color(0xFFECEFF1),
                obstacles = listOf(
                    GridPos(2, 2), GridPos(2, 3), GridPos(2, 4), GridPos(2, 5),
                    GridPos(6, 6), GridPos(7, 6), GridPos(8, 6),
                    GridPos(12, 10), GridPos(12, 11), GridPos(12, 12), GridPos(12, 13),
                    GridPos(5, 12)
                ),
                coins = listOf(
                    GridPos(1, 12), GridPos(4, 2), GridPos(10, 2),
                    GridPos(13, 4), GridPos(10, 9), GridPos(8, 11),
                    GridPos(1, 7), GridPos(13, 14)
                ),
                batteries = listOf(GridPos(1, 1), GridPos(13, 1), GridPos(1, 14), GridPos(13, 8)),
                cheese = GridPos(7, 14)
            )
        )
    }

    // Shop item states
    var shopItems by remember {
        mutableStateOf(
            listOf(
                ShopItem("acc_bowtie", "Kapalak-bo'yinbog' 🎀", "accessory", "bowtie", 15, sharedPreferences.getBoolean("acc_bowtie", false)),
                ShopItem("acc_glasses", "Ko'zoynak 🕶️", "accessory", "glasses", 25, sharedPreferences.getBoolean("acc_glasses", false)),
                ShopItem("acc_crown", "Qirol Toji 👑", "accessory", "crown", 50, sharedPreferences.getBoolean("acc_crown", false)),
                
                ShopItem("light_green", "Zumrad Yashil 💚", "light_color", "#10B981", 0, true),
                ShopItem("light_blue", "Neon Ko'k 💙", "light_color", "#3B82F6", 20, sharedPreferences.getBoolean("light_blue", false)),
                ShopItem("light_pink", "Pushti Chiroq 💖", "light_color", "#EC4899", 30, sharedPreferences.getBoolean("light_pink", false)),
                ShopItem("light_rainbow", "Kamalak 🌈", "light_color", "rainbow", 60, sharedPreferences.getBoolean("light_rainbow", false))
            )
        )
    }

    // Sync isMuted dynamically
    SoundEffects.isMuted = isMuted

    // State of active level during gameplay
    var currentLevelId by remember { mutableStateOf(1) }
    var activeLevel by remember { mutableStateOf(stages[0]) }

    fun updateCoins(amount: Int) {
        totalCoins = amount
        sharedPreferences.edit().putInt("coins", amount).apply()
    }

    fun updateUnlocked(level: Int) {
        if (level > highestUnlockedLevel) {
            highestUnlockedLevel = level
            sharedPreferences.edit().putInt("unlocked_level", level).apply()
        }
    }

    fun saveAccessory(value: String) {
        activeAccessory = value
        sharedPreferences.edit().putString("active_accessory", value).apply()
    }

    fun saveLight(value: String) {
        activeLightColor = value
        sharedPreferences.edit().putString("active_light", value).apply()
    }

    // App Scaffold
    Surface(
        modifier = Modifier.fillMaxSize(),
        color = Color(0xFFFFFBF0)
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            
            // --- MAIN CONTENT BY SCREEN ---
            Box(modifier = Modifier.weight(1f)) {
                when (screen) {
                    "menu" -> {
                        MenuScreen(
                            totalCoins = totalCoins,
                            isMuted = isMuted,
                            difficulty = difficulty,
                            onStartClick = { screen = "levels" },
                            onShopClick = { screen = "shop" },
                            onAboutClick = { screen = "about" },
                            onMuteToggle = {
                                isMuted = !isMuted
                                sharedPreferences.edit().putBoolean("is_muted", isMuted).apply()
                            },
                            onDifficultyChange = {
                                difficulty = it
                                sharedPreferences.edit().putString("difficulty", it).apply()
                            }
                        )
                    }
                    "levels" -> {
                        LevelsScreen(
                            stages = stages,
                            highestUnlockedLevel = highestUnlockedLevel,
                            onLevelSelect = { id ->
                                currentLevelId = id
                                activeLevel = stages.find { it.id == id }?.let { original ->
                                    // Deep clone level positions
                                    original.copy(
                                        obstacles = original.obstacles.map { it.copy() },
                                        coins = original.coins.map { it.copy(collected = false) },
                                        batteries = original.batteries.map { it.copy(collected = false) }
                                    )
                                } ?: stages[0]
                                screen = "game"
                            },
                            onBackClick = { screen = "menu" }
                        )
                    }
                    "game" -> {
                        GameView(
                            level = activeLevel,
                            difficulty = difficulty,
                            activeAccessory = activeAccessory,
                            activeLightColor = activeLightColor,
                            onFinish = { collectedCoins ->
                                updateCoins(totalCoins + collectedCoins)
                                if (currentLevelId == highestUnlockedLevel && currentLevelId < stages.size) {
                                    updateUnlocked(currentLevelId + 1)
                                }
                                screen = "levels"
                            },
                            onBack = { screen = "levels" }
                        )
                    }
                    "shop" -> {
                        ShopScreen(
                            totalCoins = totalCoins,
                            items = shopItems,
                            activeAccessory = activeAccessory,
                            activeLightColor = activeLightColor,
                            onBackClick = { screen = "menu" },
                            onEquipAccessory = { saveAccessory(it) },
                            onEquipLight = { saveLight(it) },
                            onBuy = { item ->
                                if (totalCoins >= item.price) {
                                    updateCoins(totalCoins - item.price)
                                    // Unlock in list
                                    shopItems = shopItems.map {
                                        if (it.id == item.id) it.copy(unlocked = true) else it
                                    }
                                    sharedPreferences.edit().putBoolean(item.id, true).apply()
                                    // Auto equip
                                    if (item.type == "accessory") saveAccessory(item.value)
                                    else saveLight(item.value)
                                    SoundEffects.playCorrect()
                                } else {
                                    SoundEffects.playIncorrect()
                                }
                            }
                        )
                    }
                    "about" -> {
                        AboutScreen(onBackClick = { screen = "menu" })
                    }
                }
            }
        }
    }
}

// --- FROSTED GLASS THEME UTILS ---
@Composable
fun FrostedGlassBackground(
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit
) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(Color(0xFFFFFBF0)) // Warm base color
    ) {
        // Glowing animated mesh background elements (glowing blobs of frosted glass)
        Canvas(modifier = Modifier.fillMaxSize()) {
            val width = size.width
            val height = size.height

            // Blob 1: Mint Green (#B9D8C2) at top-left
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Color(0xFFB9D8C2).copy(alpha = 0.5f), Color.Transparent),
                    center = Offset(width * 0.1f, height * 0.15f),
                    radius = width * 0.75f
                ),
                radius = width * 0.75f,
                center = Offset(width * 0.1f, height * 0.15f)
            )

            // Blob 2: Soft Peach (#FFB7A1) at bottom-right
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Color(0xFFFFB7A1).copy(alpha = 0.5f), Color.Transparent),
                    center = Offset(width * 0.9f, height * 0.85f),
                    radius = width * 0.85f
                ),
                radius = width * 0.85f,
                center = Offset(width * 0.9f, height * 0.85f)
            )

            // Blob 3: Warm Yellow (#F8D179) at middle-right
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Color(0xFFF8D179).copy(alpha = 0.35f), Color.Transparent),
                    center = Offset(width * 0.85f, height * 0.45f),
                    radius = width * 0.6f
                ),
                radius = width * 0.6f,
                center = Offset(width * 0.85f, height * 0.45f)
            )
        }

        content()
    }
}

fun Modifier.frostedGlassCard(shape: Shape = RoundedCornerShape(24.dp)) = this
    .shadow(elevation = 8.dp, shape = shape, clip = false, spotColor = Color(0x1F000000))
    .background(Color.White.copy(alpha = 0.45f), shape)
    .border(1.5.dp, Color.White.copy(alpha = 0.75f), shape)
    .clip(shape)

// --- MENU SCREEN ---
@Composable
fun MenuScreen(
    totalCoins: Int,
    isMuted: Boolean,
    difficulty: String,
    onStartClick: () -> Unit,
    onShopClick: () -> Unit,
    onAboutClick: () -> Unit,
    onMuteToggle: () -> Unit,
    onDifficultyChange: (String) -> Unit
) {
    var showSettings by remember { mutableStateOf(false) }

    FrostedGlassBackground(
        modifier = Modifier.fillMaxSize()
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Header
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 16.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                // Coins
                Row(
                    modifier = Modifier
                        .frostedGlassCard(RoundedCornerShape(50))
                        .padding(horizontal = 14.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("⭐", fontSize = 16.sp)
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(totalCoins.toString(), fontWeight = FontWeight.Bold, color = Color(0xFFB45309), fontSize = 14.sp)
                }

                // Control row
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    IconButton(
                        onClick = {
                            SoundEffects.playClick()
                            onMuteToggle()
                        },
                        modifier = Modifier
                            .size(44.dp)
                            .frostedGlassCard(CircleShape)
                    ) {
                        Text(if (isMuted) "🔇" else "🔊")
                    }

                    IconButton(
                        onClick = {
                            SoundEffects.playClick()
                            showSettings = true
                        },
                        modifier = Modifier
                            .size(44.dp)
                            .frostedGlassCard(CircleShape)
                    ) {
                        Text("⚙️")
                    }
                }
            }

            // Hero section
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Glowing Animated Mouse Preview container
                Box(
                    modifier = Modifier
                        .size(160.dp)
                        .frostedGlassCard(RoundedCornerShape(36.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Text("🐭", fontSize = 90.sp)
                }

                Text(
                    text = "ChipMouse",
                    fontWeight = FontWeight.Black,
                    fontSize = 38.sp,
                    color = Color(0xFF1E293B)
                )

                Text(
                    text = "Aqlli sichqoncha sarguzashtlari!",
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp,
                    color = Color(0xFFF59E0B)
                )
            }

            // Bottom Buttons
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 32.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Button(
                    onClick = {
                        SoundEffects.playClick()
                        onStartClick()
                    },
                    modifier = Modifier
                        .fillMaxWidth(0.85f)
                        .height(56.dp)
                        .shadow(8.dp, RoundedCornerShape(20.dp), spotColor = Color(0x3FF59E0B)),
                    shape = RoundedCornerShape(20.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFF59E0B))
                ) {
                    Text("O'YINNI BOSHLASH  ▶️", fontWeight = FontWeight.Black, fontSize = 16.sp, color = Color.White)
                }

                Button(
                    onClick = {
                        SoundEffects.playClick()
                        onShopClick()
                    },
                    modifier = Modifier
                        .fillMaxWidth(0.85f)
                        .height(52.dp)
                        .frostedGlassCard(RoundedCornerShape(20.dp)),
                    colors = ButtonDefaults.buttonColors(containerColor = Color.Transparent)
                ) {
                    Text("👕  SICHQONCHA USTAXONASI", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = Color(0xFFB45309))
                }

                Button(
                    onClick = {
                        SoundEffects.playClick()
                        onAboutClick()
                    },
                    modifier = Modifier
                        .fillMaxWidth(0.85f)
                        .height(52.dp)
                        .frostedGlassCard(RoundedCornerShape(20.dp)),
                    colors = ButtonDefaults.buttonColors(containerColor = Color.Transparent)
                ) {
                    Text("📖  O'YIN HAQIDA", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = Color(0xFF64748B))
                }
            }
        }
    }

    // --- SETTINGS MODAL DIALOG ---
    if (showSettings) {
        AlertDialog(
            onDismissRequest = { showSettings = false },
            title = { Text("O'yin Sozlamalari ⚙️", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    Text("Matematik daraja (savollar qiyinligi):", fontSize = 12.sp, color = Color.Gray, fontWeight = FontWeight.Bold)
                    
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        listOf(
                            "easy" to "Oson (+ / -)",
                            "medium" to "O'rtacha (*)",
                            "hard" to "Qiyin (/ / seq)"
                        ).forEach { (valStr, label) ->
                            val isSel = difficulty == valStr
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .background(
                                        if (isSel) Color(0xFFFEF3C7) else Color(0xFFF3F4F6),
                                        RoundedCornerShape(8.dp)
                                    )
                                    .border(
                                        2.dp,
                                        if (isSel) Color(0xFFF59E0B) else Color.Transparent,
                                        RoundedCornerShape(8.dp)
                                    )
                                    .clickable {
                                        SoundEffects.playClick()
                                        onDifficultyChange(valStr)
                                    }
                                    .padding(8.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    label,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (isSel) Color(0xFFB45309) else Color.DarkGray,
                                    textAlign = TextAlign.Center
                                )
                            }
                        }
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        SoundEffects.playClick()
                        showSettings = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFF59E0B))
                ) {
                    Text("SAQLASH", fontWeight = FontWeight.Bold)
                }
            }
        )
    }
}

// --- LEVELS SELECT SCREEN ---
@Composable
fun LevelsScreen(
    stages: List<LevelData>,
    highestUnlockedLevel: Int,
    onLevelSelect: (Int) -> Unit,
    onBackClick: () -> Unit
) {
    FrostedGlassBackground(
        modifier = Modifier.fillMaxSize()
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp)
        ) {
            
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(
                    onClick = {
                        SoundEffects.playClick()
                        onBackClick()
                    },
                    modifier = Modifier
                        .size(44.dp)
                        .frostedGlassCard(CircleShape)
                ) {
                    Text("⬅️")
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text("Xonani Tanlang 📍", fontWeight = FontWeight.Black, fontSize = 22.sp, color = Color(0xFF1E293B))
                    Text("Sichqoncha hozir qaysi xonaga kiradi?", fontSize = 12.sp, color = Color.Gray)
                }
            }

            Spacer(modifier = Modifier.height(24.dp))

            // Level List
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                stages.forEachIndexed { index, level ->
                    val isUnlocked = level.id <= highestUnlockedLevel
                    
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .run {
                                if (isUnlocked) this.frostedGlassCard(RoundedCornerShape(24.dp))
                                else this
                                    .background(Color.White.copy(alpha = 0.25f), RoundedCornerShape(24.dp))
                                    .border(1.dp, Color.White.copy(alpha = 0.35f), RoundedCornerShape(24.dp))
                            }
                            .clickable(enabled = isUnlocked) {
                                SoundEffects.playClick()
                                onLevelSelect(level.id)
                            }
                            .padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        // Badge / Number
                        Box(
                            modifier = Modifier
                                .size(48.dp)
                                .run {
                                    if (isUnlocked) this.frostedGlassCard(RoundedCornerShape(16.dp))
                                    else this
                                        .background(Color.White.copy(alpha = 0.2f), RoundedCornerShape(16.dp))
                                },
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = if (isUnlocked) "🏠" else "🔒",
                                fontSize = 20.sp
                            )
                        }

                        Spacer(modifier = Modifier.width(16.dp))

                        // Description
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = level.name,
                                fontWeight = FontWeight.Bold,
                                fontSize = 16.sp,
                                color = if (isUnlocked) Color(0xFF1E293B) else Color.Gray
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = level.description,
                                fontSize = 11.sp,
                                color = Color.Gray,
                                maxLines = 2
                            )
                        }

                        // Play/Unlock CTA
                        if (isUnlocked) {
                            Text("KIRISH ➡️", fontWeight = FontWeight.Bold, fontSize = 12.sp, color = Color(0xFFF59E0B))
                        } else {
                            Text("QULFLANGAN", fontWeight = FontWeight.Bold, fontSize = 10.sp, color = Color.Gray)
                        }
                    }
                }
            }
        }
    }
}

// --- GAMEPLAY SCREEN ---
@Composable
fun GameView(
    level: LevelData,
    difficulty: String,
    activeAccessory: String,
    activeLightColor: String,
    onFinish: (Int) -> Unit,
    onBack: () -> Unit
) {
    var mouseX by remember { mutableStateOf(100f) }
    var mouseY by remember { mutableStateOf(100f) }
    var targetX by remember { mutableStateOf(100f) }
    var targetY by remember { mutableStateOf(100f) }
    var mouseAngle by remember { mutableStateOf(0f) }
    var chipPower by remember { mutableStateOf(100f) }
    var dizzy by remember { mutableStateOf(false) }
    var coinRewardRun by remember { mutableStateOf(0) }
    
    var gameState by remember { mutableStateOf("playing") } // "playing", "math", "victory"

    // Math states
    var mathQuestionText by remember { mutableStateOf("") }
    var mathChoices by remember { mutableStateOf(listOf<Int>()) }
    var mathAnswer by remember { mutableStateOf(0) }
    var visualNum1 by remember { mutableStateOf(0) }
    var visualNum2 by remember { mutableStateOf(0) }
    var visualOp by remember { mutableStateOf("+") }
    var mathSelected by remember { mutableStateOf<Int?>(null) }
    var mathResult by remember { mutableStateOf<String?>(null) } // "correct", "incorrect"

    // Set up math questions dynamically when cheese caught
    fun prepareMathQuiz() {
        var num1 = 0
        var num2 = 0
        var op = "+"
        var text = ""
        var ans = 0

        if (difficulty == "easy") {
            num1 = (1..6).random()
            num2 = (1..4).random()
            val isMinus = Math.random() > 0.5 && num1 > num2
            if (isMinus) {
                op = "-"
                ans = num1 - num2
                text = "$num1 - $num2 = ?"
            } else {
                op = "+"
                ans = num1 + num2
                text = "$num1 + $num2 = ?"
            }
        } else if (difficulty == "medium") {
            num1 = (2..10).random()
            num2 = (2..6).random()
            val isMult = Math.random() > 0.5
            if (isMult) {
                num1 = (2..5).random()
                num2 = (2..5).random()
                op = "x"
                ans = num1 * num2
                text = "$num1 x $num2 = ?"
            } else {
                op = "+"
                ans = num1 + num2
                text = "$num1 + $num2 = ?"
            }
        } else {
            // Hard
            val start = (1..5).random()
            val diff = (2..4).random()
            op = "pattern"
            ans = start + diff * 3
            text = "$start, ${start + diff}, ${start + diff * 2}, [ ? ]"
            num1 = start + diff * 2
            num2 = diff
        }

        val choices = mutableSetOf(ans)
        while (choices.size < 4) {
            val fake = ans + (-5..5).random()
            if (fake >= 0 && fake != ans) {
                choices.add(fake)
            }
        }

        mathQuestionText = text
        mathChoices = choices.toList().sorted()
        mathAnswer = ans
        visualNum1 = num1
        visualNum2 = num2
        visualOp = op
        mathSelected = null
        mathResult = null
    }

    // Coroutine based physics/game cycle
    LaunchedEffect(gameState, dizzy) {
        if (gameState != "playing" || dizzy) return@LaunchedEffect
        val clampRadius = 25f

        while (true) {
            delay(16) // ~60fps

            // Move mouse smoothly toward target
            val dx = targetX - mouseX
            val dy = targetY - mouseY
            val dist = sqrt(dx * dx + dy * dy)

            if (dist > 5f) {
                mouseAngle = atan2(dy, dx) * 180f / Math.PI.toFloat()
                
                val speed = 3.5f
                val nextX = mouseX + (dx / dist) * speed
                val nextY = mouseY + (dy / dist) * speed

                // Let's assume Canvas bounds are 0 to 600f (scale logic matches viewport)
                // For simplified boundary, clamp 0..600
                val clampRadius = 25f
                var finalX = nextX.coerceIn(clampRadius, 600f - clampRadius)
                var finalY = nextY.coerceIn(clampRadius, 600f - clampRadius)

                // Simple collision resolution with obstacles (we map 15x15 to 600x600, so each tile is 40f)
                val tileSize = 40f
                level.obstacles.forEach { obs ->
                    val rx = obs.x * tileSize
                    val ry = obs.y * tileSize
                    
                    // Simple AABB Box vs Circle overlap
                    val closestX = finalX.coerceIn(rx, rx + tileSize)
                    val closestY = finalY.coerceIn(ry, ry + tileSize)
                    val distanceX = finalX - closestX
                    val distanceY = finalY - closestY
                    val distanceSquared = (distanceX * distanceX) + (distanceY * distanceY)

                    if (distanceSquared < (clampRadius * clampRadius)) {
                        // Collision! Slide back to prevent going inside
                        finalX = mouseX
                        finalY = mouseY
                    }
                }

                mouseX = finalX
                mouseY = finalY

                // Reduce power slowly while scurrying
                chipPower = max(0f, chipPower - 0.08f)
                if (chipPower <= 0f) {
                    dizzy = true
                    SoundEffects.playDizzy()
                }
            }

            // 1. Collect Coins
            val tileSize = 40f
            level.coins.forEach { coin ->
                if (!coin.collected) {
                    val cx = (coin.x + 0.5f) * tileSize
                    val cy = (coin.y + 0.5f) * tileSize
                    val distToCoin = sqrt((mouseX - cx).pow(2) + (mouseY - cy).pow(2))
                    if (distToCoin < clampRadius + 12f) {
                        coin.collected = true
                        coinRewardRun++
                        SoundEffects.playCoin()
                    }
                }
            }

            // 2. Collect Batteries
            level.batteries.forEach { bat ->
                if (!bat.collected) {
                    val bx = (bat.x + 0.5f) * tileSize
                    val by = (bat.y + 0.5f) * tileSize
                    val distToBat = sqrt((mouseX - bx).pow(2) + (mouseY - by).pow(2))
                    if (distToBat < clampRadius + 12f) {
                        bat.collected = true
                        chipPower = min(100f, chipPower + 35f)
                        SoundEffects.playBattery()
                    }
                }
            }

            // 3. Complete level/Cheese check
            val chX = (level.cheese.x + 0.5f) * tileSize
            val chY = (level.cheese.y + 0.5f) * tileSize
            val distToCheese = sqrt((mouseX - chX).pow(2) + (mouseY - chY).pow(2))
            if (distToCheese < clampRadius + 16f) {
                prepareMathQuiz()
                gameState = "math"
                break
            }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF101424)) // Dark, immersive space
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            
            // Stats Header
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color.White)
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                // Left Details
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = { SoundEffects.playClick(); onBack() }) {
                        Text("⬅️")
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Column {
                        Text(level.name, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = Color(0xFF1E293B))
                        Text(level.description, fontSize = 10.sp, color = Color.Gray, maxLines = 1)
                    }
                }

                // Power Indicator
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("💡 Quvvat: ", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color.Gray)
                    Box(
                        modifier = Modifier
                            .width(60.dp)
                            .height(14.dp)
                            .clip(RoundedCornerShape(4.dp))
                            .background(Color(0xFFE2E8F0))
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxHeight()
                                .fillMaxWidth(chipPower / 100f)
                                .background(
                                    if (chipPower > 50f) Color(0xFF10B981)
                                    else if (chipPower > 20f) Color(0xFFF59E0B)
                                    else Color(0xFFEF4444)
                                )
                        )
                    }
                }
            }

            // Canvas Area for Game Render
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                contentAlignment = Alignment.Center
            ) {
                Box(
                    modifier = Modifier
                        .size(340.dp) // Perfect fit inside standard layout
                        .clip(RoundedCornerShape(24.dp))
                        .background(level.floorColor)
                        .border(4.dp, Color(0xFF1E293B), RoundedCornerShape(24.dp))
                ) {
                    // Custom Canvas Renderer representing high visual fidelity
                    Canvas(
                        modifier = Modifier
                            .fillMaxSize()
                            .pointerInput(Unit) {
                                detectTapGestures { offset ->
                                    if (gameState == "playing" && !dizzy) {
                                        // Map coordinates based on 340dp canvas size
                                        // To internal 600x600 size
                                        targetX = offset.x * (600f / 340.dp.toPx())
                                        targetY = offset.y * (600f / 340.dp.toPx())
                                    }
                                }
                            }
                            .pointerInput(Unit) {
                                detectDragGestures { change, dragAmount ->
                                    if (gameState == "playing" && !dizzy) {
                                        targetX = change.position.x * (600f / 340.dp.toPx())
                                        targetY = change.position.y * (600f / 340.dp.toPx())
                                    }
                                }
                            }
                    ) {
                        val viewSize = size.width
                        val scale = viewSize / 600f
                        val tileSize = 40f * scale

                        // 1. Draw floor pattern grid lines
                        for (i in 1 until 15) {
                            drawLine(
                                color = Color.Black.copy(alpha = 0.03f),
                                start = Offset(i * tileSize, 0f),
                                end = Offset(i * tileSize, viewSize),
                                strokeWidth = 1f
                            )
                            drawLine(
                                color = Color.Black.copy(alpha = 0.03f),
                                start = Offset(0f, i * tileSize),
                                end = Offset(viewSize, i * tileSize),
                                strokeWidth = 1f
                            )
                        }

                        // 2. Draw coins (glowing gold stars)
                        level.coins.forEach { coin ->
                            if (!coin.collected) {
                                val cx = (coin.x + 0.5f) * tileSize
                                val cy = (coin.y + 0.5f) * tileSize
                                
                                drawCircle(
                                    color = Color(0xFFFBBF24),
                                    radius = tileSize * 0.22f,
                                    center = Offset(cx, cy)
                                )
                                drawCircle(
                                    color = Color(0xFFD97706),
                                    radius = tileSize * 0.22f,
                                    center = Offset(cx, cy),
                                    style = Stroke(width = 1.5f * scale)
                                )
                                // sparkle spot
                                drawCircle(
                                    color = Color.White,
                                    radius = tileSize * 0.06f,
                                    center = Offset(cx - tileSize * 0.05f, cy - tileSize * 0.05f)
                                )
                            }
                        }

                        // 3. Draw Batteries
                        level.batteries.forEach { bat ->
                            if (!bat.collected) {
                                val bx = (bat.x + 0.5f) * tileSize
                                val by = (bat.y + 0.5f) * tileSize
                                
                                // Draw battery cylinder
                                drawRoundRect(
                                    color = Color(0xFF3B82F6),
                                    topLeft = Offset(bx - tileSize * 0.18f, by - tileSize * 0.3f),
                                    size = Size(tileSize * 0.36f, tileSize * 0.6f),
                                    cornerRadius = CornerRadius(4f * scale)
                                )
                                // green charge
                                drawRect(
                                    color = Color(0xFF10B981),
                                    topLeft = Offset(bx - tileSize * 0.12f, by + tileSize * 0.05f),
                                    size = Size(tileSize * 0.24f, tileSize * 0.22f)
                                )
                                // metal tip
                                drawRect(
                                    color = Color(0xFF94A3B8),
                                    topLeft = Offset(bx - tileSize * 0.08f, by - tileSize * 0.35f),
                                    size = Size(tileSize * 0.16f, tileSize * 0.05f)
                                )
                            }
                        }

                        // 4. Draw Obstacles (blocks, flower pots, TV cabinets, walls)
                        level.obstacles.forEach { obs ->
                            val ox = obs.x * tileSize
                            val oy = obs.y * tileSize

                            when (level.theme) {
                                "kids_room" -> {
                                    // Toy Block
                                    drawRoundRect(
                                        color = if ((obs.x + obs.y) % 2 == 0) Color(0xFFF87171) else Color(0xFF60A5FA),
                                        topLeft = Offset(ox + 3f * scale, oy + 3f * scale),
                                        size = Size(tileSize - 6f * scale, tileSize - 6f * scale),
                                        cornerRadius = CornerRadius(6f * scale)
                                    )
                                    // block frame
                                    drawRoundRect(
                                        color = Color.White.copy(alpha = 0.5f),
                                        topLeft = Offset(ox + 6f * scale, oy + 6f * scale),
                                        size = Size(tileSize - 12f * scale, tileSize - 12f * scale),
                                        cornerRadius = CornerRadius(4f * scale),
                                        style = Stroke(width = 1.5f * scale)
                                    )
                                }
                                "kitchen" -> {
                                    // Kitchen chair leg or counter
                                    drawRoundRect(
                                        color = Color(0xFF8D6E63),
                                        topLeft = Offset(ox + 4f * scale, oy + 4f * scale),
                                        size = Size(tileSize - 8f * scale, tileSize - 8f * scale),
                                        cornerRadius = CornerRadius(4f * scale)
                                    )
                                }
                                "garden" -> {
                                    // Shrub or flower pot
                                    drawCircle(
                                        color = Color(0xFF16A34A),
                                        radius = tileSize * 0.42f,
                                        center = Offset(ox + tileSize/2, oy + tileSize/2)
                                    )
                                    drawCircle(
                                        color = Color(0xFF15803D),
                                        radius = tileSize * 0.42f,
                                        center = Offset(ox + tileSize/2, oy + tileSize/2),
                                        style = Stroke(width = 2f * scale)
                                    )
                                }
                                else -> {
                                    // Standard tech block/computer
                                    drawRoundRect(
                                        color = Color(0xFF455A64),
                                        topLeft = Offset(ox + 2f * scale, oy + 2f * scale),
                                        size = Size(tileSize - 4f * scale, tileSize - 4f * scale),
                                        cornerRadius = CornerRadius(4f * scale)
                                    )
                                }
                            }
                        }

                        // 5. Draw Goal (Cheese)
                        val chx = (level.cheese.x + 0.5f) * tileSize
                        val chy = (level.cheese.y + 0.5f) * tileSize
                        val cheesePath = Path().apply {
                            moveTo(chx, chy - tileSize * 0.4f)
                            lineTo(chx + tileSize * 0.4f, chy + tileSize * 0.3f)
                            lineTo(chx - tileSize * 0.4f, chy + tileSize * 0.3f)
                            close()
                        }
                        drawPath(cheesePath, color = Color(0xFFFBBF24))
                        drawPath(cheesePath, color = Color(0xFFD97706), style = Stroke(width = 2f * scale))
                        
                        // cheese holes
                        drawCircle(Color(0xFFD97706), radius = tileSize * 0.05f, center = Offset(chx - tileSize * 0.08f, chy + tileSize * 0.1f))
                        drawCircle(Color(0xFFD97706), radius = tileSize * 0.07f, center = Offset(chx + tileSize * 0.1f, chy + tileSize * 0.15f))
                        drawCircle(Color(0xFFD97706), radius = tileSize * 0.04f, center = Offset(chx - tileSize * 0.03f, chy - tileSize * 0.1f))

                        // --- DRAW MOUSE ---
                        // Dynamic light gradient color
                        val resolvedLightColor = if (activeLightColor == "rainbow") {
                            // Rainbow phase shifting
                            Color.hsl((System.currentTimeMillis() / 15 % 360).toFloat(), 1f, 0.65f)
                        } else {
                            Color(android.graphics.Color.parseColor(activeLightColor))
                        }

                        val mx = mouseX * scale
                        val my = mouseY * scale
                        val r = (tileSize * 0.45f)

                        // Light Glow (Fog of war is dynamically simulated with high opacity dark circles representing a single soft glowing cone)
                        // Underneath, we draw a golden/colored bulb bloom
                        drawCircle(
                            brush = Brush.radialGradient(
                                colors = listOf(resolvedLightColor.copy(alpha = 0.45f), Color.Transparent),
                                center = Offset(mx, my),
                                radius = tileSize * 2f
                            ),
                            radius = tileSize * 2f,
                            center = Offset(mx, my)
                        )

                        // Draw mouse graphics
                        rotate(degrees = mouseAngle, pivot = Offset(mx, my)) {
                            // Tail
                            val tailPath = Path().apply {
                                moveTo(mx - r, my)
                                cubicTo(mx - r - 10f, my - 5f, mx - r - 15f, my + 5f, mx - r - 22f, my)
                            }
                            drawPath(tailPath, color = Color(0xFFD7CCC8), style = Stroke(width = 3f * scale))

                            // Body
                            drawOval(
                                color = Color(0xFFC4A482),
                                topLeft = Offset(mx - r * 1.1f, my - r * 0.85f),
                                size = Size(r * 2.2f, r * 1.7f)
                            )

                            // Ears
                            drawCircle(Color(0xFFC4A482), radius = r * 0.35f, center = Offset(mx - r * 0.4f, my - r * 0.7f))
                            drawCircle(Color(0xFFC4A482), radius = r * 0.35f, center = Offset(mx - r * 0.4f, my + r * 0.7f))
                            drawCircle(Color(0xFFFFA7A7), radius = r * 0.22f, center = Offset(mx - r * 0.4f, my - r * 0.7f))
                            drawCircle(Color(0xFFFFA7A7), radius = r * 0.22f, center = Offset(mx - r * 0.4f, my + r * 0.7f))

                            // Eyes
                            drawCircle(Color(0xFF1E293B), radius = 4f * scale, center = Offset(mx + r * 0.4f, my - r * 0.3f))
                            drawCircle(Color(0xFF1E293B), radius = 4f * scale, center = Offset(mx + r * 0.4f, my + r * 0.3f))
                            
                            // Nose
                            drawCircle(Color(0xFFFFA7A7), radius = 4f * scale, center = Offset(mx + r, my))

                            // Chip
                            drawRoundRect(
                                color = Color(0xFF475569),
                                topLeft = Offset(mx - r * 0.2f, my - r * 0.2f),
                                size = Size(r * 0.4f, r * 0.4f),
                                cornerRadius = CornerRadius(2f * scale)
                            )
                            // glowing led
                            drawCircle(resolvedLightColor, radius = 3f * scale, center = Offset(mx, my))

                            // ACCESSORIES
                            when (activeAccessory) {
                                "bowtie" -> {
                                    // red bowtie at neck
                                    drawRoundRect(
                                        color = Color(0xFFEF4444),
                                        topLeft = Offset(mx - r * 0.7f, my - r * 0.3f),
                                        size = Size(r * 0.4f, r * 0.6f),
                                        cornerRadius = CornerRadius(2f * scale)
                                    )
                                    drawCircle(Color(0xFFB91C1C), radius = 3f * scale, center = Offset(mx - r * 0.5f, my))
                                }
                                "glasses" -> {
                                    // cool black sunglasses
                                    drawCircle(Color(0xFF0F172A), radius = 6f * scale, center = Offset(mx + r * 0.4f, my - r * 0.3f))
                                    drawCircle(Color(0xFF0F172A), radius = 6f * scale, center = Offset(mx + r * 0.4f, my + r * 0.3f))
                                    drawLine(Color(0xFF475569), start = Offset(mx + r * 0.4f, my - r * 0.3f), end = Offset(mx + r * 0.4f, my + r * 0.3f), strokeWidth = 2f)
                                }
                                "crown" -> {
                                    // golden crown
                                    val cyOffset = my - 12f * scale
                                    val crownPath = Path().apply {
                                        moveTo(mx - 8f * scale, cyOffset)
                                        lineTo(mx - 10f * scale, cyOffset - 8f * scale)
                                        lineTo(mx - 4f * scale, cyOffset - 2f * scale)
                                        lineTo(mx, cyOffset - 12f * scale)
                                        lineTo(mx + 4f * scale, cyOffset - 2f * scale)
                                        lineTo(mx + 10f * scale, cyOffset - 8f * scale)
                                        lineTo(mx + 8f * scale, cyOffset)
                                        close()
                                    }
                                    drawPath(crownPath, color = Color(0xFFFBBF24))
                                }
                            }
                        }

                        // Star dizzy orbit if dizzy
                        if (dizzy) {
                            drawCircle(
                                color = Color(0xFFFBBF24),
                                radius = 4f * scale,
                                center = Offset(mx + sin(System.currentTimeMillis() / 100.0).toFloat() * 15f * scale, my - 18f * scale)
                            )
                        }
                    }
                }
            }

            // --- MATH TRIVIA / OVERLAY PORTION ---
            if (gameState == "math") {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .frostedGlassCard(RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp))
                        .padding(24.dp)
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(16.dp)
                    ) {
                        Text(
                            "Super-Chip Savoli! 🎓",
                            fontWeight = FontWeight.Black,
                            fontSize = 20.sp,
                            color = Color(0xFF1E293B)
                        )
                        Text(
                            "Savolga to'g'ri javob bering va pishloqni hazm qiling!",
                            fontSize = 11.sp,
                            color = Color.Gray,
                            textAlign = TextAlign.Center
                        )

                        // Question card
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(Color.White.copy(alpha = 0.5f), RoundedCornerShape(24.dp))
                                .border(1.5.dp, Color.White.copy(alpha = 0.8f), RoundedCornerShape(24.dp))
                                .padding(20.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = mathQuestionText,
                                fontWeight = FontWeight.Black,
                                fontSize = 28.sp,
                                color = Color(0xFF1E293B)
                            )
                        }

                        // visual aids for kids
                        if (visualOp != "pattern") {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(Color(0xFFFFFBEB), RoundedCornerShape(12.dp))
                                    .padding(8.dp),
                                horizontalArrangement = Arrangement.Center,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "🧀".repeat(visualNum1),
                                    fontSize = 14.sp
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(visualOp, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = Color.Gray)
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = "🧀".repeat(visualNum2),
                                    fontSize = 14.sp
                                )
                            }
                        }

                        // Choices list grid
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            mathChoices.forEach { choice ->
                                val isSelected = mathSelected == choice
                                val bg = if (isSelected) {
                                    if (mathResult == "correct") Color(0xFF10B981) else Color(0xFFEF4444)
                                } else {
                                    Color.White
                                }
                                val textColor = if (isSelected) Color.White else Color(0xFF1E293B)

                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .run {
                                            if (isSelected) {
                                                this.background(bg, RoundedCornerShape(16.dp))
                                            } else {
                                                this.frostedGlassCard(RoundedCornerShape(16.dp))
                                            }
                                        }
                                        .clickable(enabled = mathSelected == null) {
                                            mathSelected = choice
                                            if (choice == mathAnswer) {
                                                mathResult = "correct"
                                                SoundEffects.playCorrect()
                                                // End stage, award points
                                                CoroutineScope(Dispatchers.Main).launch {
                                                    delay(1200)
                                                    onFinish(coinRewardRun * 10 + 15) // raw coins + math bonus
                                                }
                                            } else {
                                                mathResult = "incorrect"
                                                SoundEffects.playIncorrect()
                                                CoroutineScope(Dispatchers.Main).launch {
                                                    delay(1200)
                                                    mathSelected = null
                                                    mathResult = null
                                                }
                                            }
                                        }
                                        .padding(vertical = 12.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(choice.toString(), fontWeight = FontWeight.Bold, fontSize = 18.sp, color = textColor)
                                }
                            }
                        }
                    }
                }
            }

            // Dizzy/Restart bar
            if (dizzy && gameState == "playing") {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp)
                        .frostedGlassCard(RoundedCornerShape(24.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("Sichqoncha charchab qoldi! 💫", fontWeight = FontWeight.Bold, color = Color(0xFF991B1B))
                        Spacer(modifier = Modifier.height(8.dp))
                        Button(
                            onClick = {
                                SoundEffects.playClick()
                                mouseX = 100f
                                mouseY = 100f
                                targetX = 100f
                                targetY = 100f
                                chipPower = 100f
                                dizzy = false
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444))
                        ) {
                            Text("QAYTADAN BOSHLASH", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}

// --- SHOP SCREEN ---
@Composable
fun ShopScreen(
    totalCoins: Int,
    items: List<ShopItem>,
    activeAccessory: String,
    activeLightColor: String,
    onBackClick: () -> Unit,
    onEquipAccessory: (String) -> Unit,
    onEquipLight: (String) -> Unit,
    onBuy: (ShopItem) -> Unit
) {
    FrostedGlassBackground(
        modifier = Modifier.fillMaxSize()
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp)
        ) {
            
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(
                        onClick = { SoundEffects.playClick(); onBackClick() },
                        modifier = Modifier
                            .size(44.dp)
                            .frostedGlassCard(CircleShape)
                    ) {
                        Text("⬅️")
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Column {
                        Text("Ustaxona 🛠️", fontWeight = FontWeight.Black, fontSize = 22.sp, color = Color(0xFF1E293B))
                        Text("Chiroyli kiyimlar va LED ranglari", fontSize = 12.sp, color = Color.Gray)
                    }
                }

                // Coins
                Row(
                    modifier = Modifier
                        .frostedGlassCard(RoundedCornerShape(50))
                        .padding(horizontal = 14.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("⭐", fontSize = 16.sp)
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(totalCoins.toString(), fontWeight = FontWeight.Bold, color = Color(0xFFB45309))
                }
            }

            Spacer(modifier = Modifier.height(24.dp))

            // Accessories Label
            Text("🧢 Kiyimlar va Aksessuarlar", fontWeight = FontWeight.Bold, fontSize = 16.sp, color = Color(0xFF475569))
            Spacer(modifier = Modifier.height(12.dp))

            // Grid of Accessories
            LazyVerticalGrid(
                columns = GridCells.Fixed(2),
                horizontalArrangement = Arrangement.spacedBy(16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                items(items) { item ->
                    val isActive = if (item.type == "accessory") activeAccessory == item.value else activeLightColor == item.value
                    
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .run {
                                if (isActive) {
                                    this
                                        .shadow(12.dp, RoundedCornerShape(24.dp), spotColor = Color(0xFFF59E0B))
                                        .background(Color.White.copy(alpha = 0.6f), RoundedCornerShape(24.dp))
                                        .border(2.dp, Color(0xFFF59E0B), RoundedCornerShape(24.dp))
                                } else {
                                    this.frostedGlassCard(RoundedCornerShape(24.dp))
                                }
                            }
                            .padding(16.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            // Icon Preview
                            Box(
                                modifier = Modifier
                                    .size(60.dp)
                                    .background(Color(0xFFF8FAFC), CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = when (item.value) {
                                        "bowtie" -> "🎀"
                                        "glasses" -> "🕶️"
                                        "crown" -> "👑"
                                        "rainbow" -> "🌈"
                                        else -> "💡"
                                    },
                                    fontSize = 28.sp
                                )
                            }

                            Text(item.name, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = Color(0xFF1E293B))

                            if (isActive) {
                                Box(
                                    modifier = Modifier
                                        .background(Color(0xFFF59E0B), RoundedCornerShape(8.dp))
                                        .padding(horizontal = 12.dp, vertical = 6.dp)
                                ) {
                                    Text("TAQILGAN", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                                }
                            } else if (item.unlocked) {
                                Button(
                                    onClick = {
                                        SoundEffects.playClick()
                                        if (item.type == "accessory") onEquipAccessory(item.value)
                                        else onEquipLight(item.value)
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFE2E8F0)),
                                    shape = RoundedCornerShape(8.dp),
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)
                                ) {
                                    Text("TAQISH", color = Color.DarkGray, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                                }
                            } else {
                                Button(
                                    onClick = { onBuy(item) },
                                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFF59E0B)),
                                    shape = RoundedCornerShape(8.dp),
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)
                                ) {
                                    Text("⭐ ${item.price}", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

// --- ABOUT SCREEN ---
@Composable
fun AboutScreen(onBackClick: () -> Unit) {
    FrostedGlassBackground(
        modifier = Modifier.fillMaxSize()
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp)
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(
                    onClick = { SoundEffects.playClick(); onBackClick() },
                    modifier = Modifier
                        .size(44.dp)
                        .frostedGlassCard(CircleShape)
                ) {
                    Text("⬅️")
                }
                Spacer(modifier = Modifier.width(12.dp))
                Text("O'yin Haqida 📖", fontWeight = FontWeight.Black, fontSize = 22.sp, color = Color(0xFF1E293B))
            }

            Spacer(modifier = Modifier.height(24.dp))

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .frostedGlassCard(RoundedCornerShape(24.dp))
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Text(
                    text = "ChipMouse: Sinov Maydoni",
                    fontWeight = FontWeight.Black,
                    fontSize = 18.sp,
                    color = Color(0xFFF59E0B)
                )

                Text(
                    text = "Bu 5-10 yoshli bolalar uchun mo'ljallangan, fikrlash va matematik ko'nikmalarni rivojlantiruvchi ta'limiy o'yin.",
                    fontSize = 13.sp,
                    color = Color.DarkGray
                )

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color.White.copy(alpha = 0.4f), RoundedCornerShape(16.dp))
                        .border(1.dp, Color.White.copy(alpha = 0.6f), RoundedCornerShape(16.dp))
                        .padding(12.dp)
                ) {
                    Text(
                        text = "💡 Matematik Qatlam: Har bir bosqichda pishloq topilganda, sichqonchaning super-chipi matematik boshqotirma tayyorlaydi. Uni to'g'ri yechib keyingi xonalarni qulfdan oching!",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFFB45309)
                    )
                }

                Text(
                    text = "Asosiy Mexanika:\n• Ekranga bosib sichqonchani pishloq tomon harakatlantiring.\n• Batareyalar yig'ib sichqoncha quvvatini saqlang.\n• Tangalar to'plab sichqonchaga ajoyib kiyimlar xarid qiling!",
                    fontSize = 12.sp,
                    color = Color.Gray,
                    lineHeight = 18.sp
                )
            }
        }
    }
}
