package com.openmovies.app

import android.app.DownloadManager
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import androidx.core.graphics.PathParser
import android.text.InputType
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.recyclerview.widget.GridLayoutManager
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.google.android.material.navigation.NavigationBarView
import java.util.Locale

class MainActivity : AppCompatActivity() {

    private lateinit var repo: CatalogRepository
    private lateinit var posterLoader: PosterLoader
    private lateinit var userStore: UserStore

    private lateinit var contentHost: FrameLayout
    private lateinit var bottomNav: BottomNavigationView

    // Tab root views
    private lateinit var homeSwipe: SwipeRefreshLayout
    private lateinit var discoverRoot: LinearLayout
    private lateinit var animeRoot: LinearLayout
    private lateinit var searchRoot: LinearLayout
    private lateinit var libraryScroll: ScrollView

    // Home widgets
    private var heroItem: MediaItem = CuratedCatalog.HERO_MOVIE
    private lateinit var heroBackdrop: ImageView
    private lateinit var heroTitle: TextView
    private lateinit var heroMeta: TextView
    private lateinit var heroSynopsis: TextView
    private lateinit var heroSaveBtn: Button
    private lateinit var continueSection: LinearLayout
    private lateinit var continueAdapter: MediaAdapter
    private lateinit var trendingMoviesAdapter: MediaAdapter
    private lateinit var trendingTvAdapter: MediaAdapter
    private lateinit var trendingAnimeAdapter: MediaAdapter
    private lateinit var topRatedAdapter: MediaAdapter

    // Discover widgets
    private var discoverType = "movie"
    private var discoverFeed = "trending"
    private var discoverLang = "All"
    private var discoverRegion = "all"
    private lateinit var discoverFiltersContainer: LinearLayout
    private lateinit var discoverAdapter: MediaAdapter
    private lateinit var discoverProgress: ProgressBar
    private lateinit var discoverStatusText: TextView

    // Anime widgets
    private var animeFeed = "trending"
    private var animeGenre = "All"
    private lateinit var animeFiltersContainer: LinearLayout
    private lateinit var animeAdapter: MediaAdapter
    private lateinit var animeProgress: ProgressBar
    private lateinit var animeStatusText: TextView

    // Search widgets
    private lateinit var searchInput: EditText
    private lateinit var directIdInput: EditText
    private lateinit var searchAdapter: MediaAdapter
    private lateinit var searchProgress: ProgressBar
    private lateinit var searchStatusText: TextView

    // Library widgets
    private lateinit var libraryDownloadsList: LinearLayout
    private lateinit var libraryWatchlistSection: LinearLayout
    private lateinit var libraryWatchlistAdapter: MediaAdapter
    private lateinit var libraryHistorySection: LinearLayout
    private lateinit var libraryHistoryAdapter: MediaAdapter
    private lateinit var libraryStatsText: TextView

    companion object {
        private const val TAB_HOME = 1
        private const val TAB_DISCOVER = 2
        private const val TAB_ANIME = 3
        private const val TAB_SEARCH = 4
        private const val TAB_LIBRARY = 5
        private const val STATE_ACTIVE_TAB = "active_tab"
    }

    private var currentTabId: Int = TAB_HOME

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putInt(STATE_ACTIVE_TAB, currentTabId)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        UiHelpers.applySavedTheme(this)
        setTheme(if (UiHelpers.IS_DARK_MODE) R.style.Theme_OpenMovies_Dark else R.style.Theme_OpenMovies_Light)
        super.onCreate(savedInstanceState)

        currentTabId = savedInstanceState?.getInt(STATE_ACTIVE_TAB, TAB_HOME) ?: TAB_HOME

        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = Color.parseColor(UiHelpers.COLOR_BG)
        window.navigationBarColor = Color.parseColor(UiHelpers.COLOR_BG)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = !UiHelpers.IS_DARK_MODE
            isAppearanceLightNavigationBars = !UiHelpers.IS_DARK_MODE
        }

        repo = CatalogRepository(this)
        posterLoader = PosterLoader(this)
        userStore = UserStore(this)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = UiHelpers.dotGridBackground(this@MainActivity)
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        // Top App Header
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor(UiHelpers.COLOR_BG))
            setPadding(UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 10), UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 10))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }
        val brandText = TextView(this).apply {
            text = if (UiHelpers.IS_NOTHING_THEME) "OPEN MOVIES" else "Open Movies"
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
            setTypeface(UiHelpers.headingTypeface(), Typeface.BOLD)
            letterSpacing = if (UiHelpers.IS_NOTHING_THEME) 0.08f else 0.0f
            isSingleLine = true
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val themeSwitch = TextView(this).apply {
            val nothingOn = UiHelpers.IS_NOTHING_THEME
            text = if (nothingOn) "● NOTHING" else "○ CLASSIC"
            setTextColor(Color.parseColor(if (nothingOn) UiHelpers.COLOR_TEXT else UiHelpers.COLOR_TEXT_SECONDARY))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
            setTypeface(UiHelpers.headingTypeface(), Typeface.BOLD)
            letterSpacing = if (nothingOn) 0.06f else 0.01f
            isSingleLine = true
            background = UiHelpers.roundedBg(
                fillHex = UiHelpers.COLOR_SURFACE,
                radiusDp = UiHelpers.btnRadiusDp(),
                context = this@MainActivity,
                strokeHex = if (nothingOn) UiHelpers.COLOR_ACCENT else UiHelpers.COLOR_BORDER_STRONG
            )
            setPadding(UiHelpers.dp(this@MainActivity, 9), UiHelpers.dp(this@MainActivity, 6), UiHelpers.dp(this@MainActivity, 9), UiHelpers.dp(this@MainActivity, 6))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { setMargins(0, 0, UiHelpers.dp(this@MainActivity, 6), 0) }
            setOnClickListener {
                UiHelpers.toggleTheme(this@MainActivity)
                recreate()
            }
        }
        val modeSwitch = TextView(this).apply {
            val darkOn = UiHelpers.IS_DARK_MODE
            text = if (darkOn) "☀" else "☾"
            contentDescription = if (darkOn) "Switch to Light mode" else "Switch to Dark mode"
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            gravity = Gravity.CENTER
            background = UiHelpers.roundedBg(
                fillHex = UiHelpers.COLOR_SURFACE,
                radiusDp = UiHelpers.btnRadiusDp(),
                context = this@MainActivity,
                strokeHex = if (UiHelpers.IS_NOTHING_THEME) UiHelpers.COLOR_BORDER_STRONG else UiHelpers.COLOR_BORDER
            )
            val sizePx = UiHelpers.dp(this@MainActivity, 30)
            layoutParams = LinearLayout.LayoutParams(sizePx, sizePx)
            setOnClickListener {
                UiHelpers.toggleMode(this@MainActivity)
                recreate()
            }
        }
        header.addView(UiHelpers.brandLogoMark(this, 24))
        header.addView(brandText)
        header.addView(themeSwitch)
        header.addView(modeSwitch)

        contentHost = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
        }

        homeSwipe = buildHomeTab()
        discoverRoot = buildDiscoverTab()
        animeRoot = buildAnimeTab()
        searchRoot = buildSearchTab()
        libraryScroll = buildLibraryTab()

        contentHost.addView(homeSwipe)
        contentHost.addView(discoverRoot)
        contentHost.addView(animeRoot)
        contentHost.addView(searchRoot)
        contentHost.addView(libraryScroll)

        bottomNav = BottomNavigationView(this).apply {
            elevation = 0f
            setBackgroundColor(Color.parseColor(UiHelpers.COLOR_BG))
            val navTint = ColorStateList(
                arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()),
                intArrayOf(Color.parseColor(UiHelpers.COLOR_ACCENT), Color.parseColor(UiHelpers.COLOR_TEXT_MUTED))
            )
            itemIconTintList = navTint
            itemTextColor = navTint
            itemActiveIndicatorColor = ColorStateList.valueOf(Color.parseColor(UiHelpers.COLOR_ACCENT_TINT))
            labelVisibilityMode = NavigationBarView.LABEL_VISIBILITY_LABELED
            menu.add(0, TAB_HOME, 0, "Home").setIcon(R.drawable.ic_nav_home)
            menu.add(0, TAB_DISCOVER, 1, "Discover").setIcon(R.drawable.ic_nav_discover)
            menu.add(0, TAB_ANIME, 2, "Anime").setIcon(R.drawable.ic_nav_anime)
            menu.add(0, TAB_SEARCH, 3, "Search").setIcon(R.drawable.ic_nav_search)
            menu.add(0, TAB_LIBRARY, 4, "Library").setIcon(R.drawable.ic_nav_library)
            setOnItemSelectedListener { item ->
                showTab(item.itemId)
                true
            }
            selectedItemId = currentTabId
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        root.addView(header)
        root.addView(UiHelpers.dottedDivider(this))
        root.addView(contentHost)
        root.addView(UiHelpers.dottedDivider(this))
        root.addView(bottomNav)
        setContentView(root)

        showTab(currentTabId)
        loadHomeData(forceRefresh = false)
        loadDiscoverData(forceRefresh = false)
        loadAnimeData(forceRefresh = false)
    }

    override fun onResume() {
        super.onResume()
        refreshLibraryAndContinue()
    }

    private fun showTab(tabId: Int) {
        currentTabId = tabId
        homeSwipe.visibility = if (tabId == TAB_HOME) View.VISIBLE else View.GONE
        discoverRoot.visibility = if (tabId == TAB_DISCOVER) View.VISIBLE else View.GONE
        animeRoot.visibility = if (tabId == TAB_ANIME) View.VISIBLE else View.GONE
        searchRoot.visibility = if (tabId == TAB_SEARCH) View.VISIBLE else View.GONE
        libraryScroll.visibility = if (tabId == TAB_LIBRARY) View.VISIBLE else View.GONE
        if (tabId == TAB_LIBRARY || tabId == TAB_HOME) {
            refreshLibraryAndContinue()
        }
    }

    private fun openPlayer(item: MediaItem) {
        userStore.recordHistory(item)
        val intent = Intent(this, PlayerActivity::class.java).apply {
            putExtra("media_json", item.toJson().toString())
        }
        startActivity(intent)
    }

    // ==================== HOME TAB ====================

    private fun buildHomeTab(): SwipeRefreshLayout {
        val swipe = SwipeRefreshLayout(this).apply {
            setColorSchemeColors(Color.parseColor(UiHelpers.COLOR_ACCENT))
            setProgressBackgroundColorSchemeColor(Color.parseColor(UiHelpers.COLOR_SURFACE))
            setOnRefreshListener { loadHomeData(forceRefresh = true) }
        }

        val scroll = ScrollView(this)
        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, 0, 0, UiHelpers.dp(this@MainActivity, 24))
        }

        // Hero Spotlight Card
        val heroFrame = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                UiHelpers.dp(this@MainActivity, 290)
            ).apply {
                setMargins(UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 8), UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 18))
            }
            background = UiHelpers.roundedBg(
                UiHelpers.COLOR_SURFACE,
                UiHelpers.heroRadiusDp(),
                this@MainActivity,
                if (UiHelpers.IS_NOTHING_THEME) UiHelpers.COLOR_BORDER_STRONG else UiHelpers.COLOR_BORDER
            )
            clipToOutline = true
        }

        heroBackdrop = ImageView(this).apply {
            scaleType = ImageView.ScaleType.CENTER_CROP
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }

        val heroScrim = View(this).apply {
            background = android.graphics.drawable.GradientDrawable(
                android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#33070709"), Color.parseColor("#EE070709"))
            )
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }

        val heroInfo = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(UiHelpers.dp(this@MainActivity, 16), UiHelpers.dp(this@MainActivity, 16), UiHelpers.dp(this@MainActivity, 16), UiHelpers.dp(this@MainActivity, 16))
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM
            )
        }

        heroMeta = TextView(this).apply {
            setTextColor(Color.parseColor("#E4E4E7"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        }
        heroTitle = TextView(this).apply {
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (UiHelpers.IS_NOTHING_THEME) 20.5f else 22f)
            setTypeface(UiHelpers.headingTypeface(), Typeface.BOLD)
            letterSpacing = if (UiHelpers.IS_NOTHING_THEME) 0.04f else 0f
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
            setPadding(0, UiHelpers.dp(this@MainActivity, 4), 0, UiHelpers.dp(this@MainActivity, 4))
        }
        heroSynopsis = TextView(this).apply {
            setTextColor(Color.parseColor("#D4D4D8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
        }

        val heroBtns = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, UiHelpers.dp(this@MainActivity, 12), 0, 0)
        }
        val watchBtn = Button(this).apply {
            text = if (UiHelpers.IS_NOTHING_THEME) "▶ WATCH NOW" else "▶ Watch Now"
            isAllCaps = false
            setTextColor(Color.WHITE)
            setTypeface(UiHelpers.headingTypeface(), Typeface.BOLD)
            textSize = if (UiHelpers.IS_NOTHING_THEME) 12f else 13f
            background = UiHelpers.roundedBg(UiHelpers.COLOR_ACCENT, UiHelpers.btnRadiusDp(), this@MainActivity)
            setPadding(UiHelpers.dp(this@MainActivity, 18), 0, UiHelpers.dp(this@MainActivity, 18), 0)
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, UiHelpers.dp(this@MainActivity, 40)).apply {
                setMargins(0, 0, UiHelpers.dp(this@MainActivity, 10), 0)
            }
            setOnClickListener { openPlayer(heroItem) }
        }
        heroSaveBtn = Button(this).apply {
            text = if (UiHelpers.IS_NOTHING_THEME) "+ WATCHLIST" else "+ Watchlist"
            isAllCaps = false
            setTextColor(Color.WHITE)
            setTypeface(UiHelpers.headingTypeface(), Typeface.BOLD)
            textSize = if (UiHelpers.IS_NOTHING_THEME) 12f else 13f
            background = UiHelpers.roundedBg("#CC0A0A0A", UiHelpers.btnRadiusDp(), this@MainActivity, "#66FFFFFF")
            setPadding(UiHelpers.dp(this@MainActivity, 14), 0, UiHelpers.dp(this@MainActivity, 14), 0)
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, UiHelpers.dp(this@MainActivity, 40))
            setOnClickListener {
                userStore.toggleWatchlist(heroItem)
                bindHero(heroItem)
                refreshLibraryAndContinue()
            }
        }
        heroBtns.addView(watchBtn)
        heroBtns.addView(heroSaveBtn)

        heroInfo.addView(heroMeta)
        heroInfo.addView(heroTitle)
        heroInfo.addView(heroSynopsis)
        heroInfo.addView(heroBtns)

        heroFrame.addView(heroBackdrop)
        heroFrame.addView(heroScrim)
        heroFrame.addView(heroInfo)
        body.addView(heroFrame)

        // Carousels
        continueAdapter = MediaAdapter(posterLoader, isHorizontal = true, onClick = ::openPlayer)
        continueSection = createCarouselSection("Continue Watching", continueAdapter)
        body.addView(continueSection)

        trendingMoviesAdapter = MediaAdapter(posterLoader, isHorizontal = true, onClick = ::openPlayer)
        body.addView(createCarouselSection("Trending Movies", trendingMoviesAdapter))

        trendingTvAdapter = MediaAdapter(posterLoader, isHorizontal = true, onClick = ::openPlayer)
        body.addView(createCarouselSection("Trending TV Shows", trendingTvAdapter))

        trendingAnimeAdapter = MediaAdapter(posterLoader, isHorizontal = true, onClick = ::openPlayer)
        body.addView(createCarouselSection("Trending Anime", trendingAnimeAdapter))

        topRatedAdapter = MediaAdapter(posterLoader, isHorizontal = true, onClick = ::openPlayer)
        body.addView(createCarouselSection("Top Rated Worldwide", topRatedAdapter))

        body.addView(
            createSocialLinksCard().apply {
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    setMargins(
                        UiHelpers.dp(this@MainActivity, 14),
                        UiHelpers.dp(this@MainActivity, 4),
                        UiHelpers.dp(this@MainActivity, 14),
                        UiHelpers.dp(this@MainActivity, 20)
                    )
                }
            }
        )

        // Render curated defaults immediately for zero-latency launch
        bindHero(CuratedCatalog.HERO_MOVIE)
        trendingMoviesAdapter.submitList(CuratedCatalog.SEED_MOVIES)
        trendingTvAdapter.submitList(CuratedCatalog.SEED_TV_SHOWS)
        trendingAnimeAdapter.submitList(CuratedCatalog.SEED_ANIME)
        topRatedAdapter.submitList(CuratedCatalog.SEED_MOVIES)

        scroll.addView(body)
        swipe.addView(scroll)
        return swipe
    }

    private fun openExternalUrl(url: String) {
        runCatching {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        }.onFailure {
            Toast.makeText(this, "Could not open link", Toast.LENGTH_SHORT).show()
        }
    }

    private fun createSocialLinksCard(): LinearLayout {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(0, UiHelpers.dp(this@MainActivity, 6), 0, UiHelpers.dp(this@MainActivity, 6))
        }

        fun iconButton(contentDesc: String, url: String, marginRightDp: Int, drawIcon: (Canvas, Float, Float, Int) -> Unit): FrameLayout {
            val sizePx = UiHelpers.dp(this@MainActivity, 44)
            val tint = Color.parseColor(UiHelpers.COLOR_TEXT)
            val iconView = object : View(this@MainActivity) {
                override fun onDraw(canvas: Canvas) {
                    super.onDraw(canvas)
                    drawIcon(canvas, width.toFloat(), height.toFloat(), tint)
                }
            }.apply {
                val inner = UiHelpers.dp(this@MainActivity, 20)
                layoutParams = FrameLayout.LayoutParams(inner, inner, Gravity.CENTER)
            }
            return FrameLayout(this).apply {
                contentDescription = contentDesc
                isClickable = true
                isFocusable = true
                background = UiHelpers.roundedBg(
                    fillHex = UiHelpers.COLOR_SURFACE,
                    radiusDp = if (UiHelpers.IS_NOTHING_THEME) 4 else 10,
                    context = this@MainActivity,
                    strokeHex = UiHelpers.COLOR_BORDER
                )
                layoutParams = LinearLayout.LayoutParams(sizePx, sizePx).apply {
                    setMargins(0, 0, UiHelpers.dp(this@MainActivity, marginRightDp), 0)
                }
                addView(iconView)
                setOnClickListener { openExternalUrl(url) }
            }
        }

        val instagramBtn = iconButton("Instagram", "https://instagram.com/thamapra", 12) { canvas, w, h, tint ->
            val stroke = w * 0.085f
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = tint
                style = Paint.Style.STROKE
                strokeWidth = stroke
                strokeCap = Paint.Cap.ROUND
                strokeJoin = Paint.Join.ROUND
            }
            val inset = stroke * 0.9f
            canvas.drawRoundRect(RectF(inset, inset, w - inset, h - inset), w * 0.24f, h * 0.24f, paint)
            canvas.drawCircle(w * 0.5f, h * 0.5f, w * 0.19f, paint)
            paint.style = Paint.Style.FILL
            canvas.drawCircle(w * 0.74f, h * 0.26f, w * 0.06f, paint)
        }

        val githubPath: Path? = runCatching {
            PathParser.createPathFromPathData(
                "M 12 0 C 5.37 0 0 5.37 0 12 c 0 5.31 3.435 9.795 8.205 11.385 c 0.6 0.105 0.825 -0.255 0.825 -0.57 c 0 -0.285 -0.015 -1.23 -0.015 -2.235 c -3.015 0.555 -3.795 -0.735 -4.035 -1.41 c -0.135 -0.345 -0.72 -1.41 -1.23 -1.695 c -0.42 -0.225 -1.02 -0.78 -0.015 -0.795 c 0.945 -0.015 1.62 0.87 1.845 1.23 c 1.08 1.815 2.805 1.305 3.495 0.99 c 0.105 -0.78 0.42 -1.305 0.765 -1.605 c -2.67 -0.3 -5.46 -1.335 -5.46 -5.925 c 0 -1.305 0.465 -2.385 1.23 -3.225 c -0.12 -0.3 -0.54 -1.53 0.12 -3.18 c 0 0 1.005 -0.315 3.3 1.23 c 0.96 -0.27 1.98 -0.405 3 -0.405 s 2.04 0.135 3 0.405 c 2.295 -1.56 3.3 -1.23 3.3 -1.23 c 0.66 1.65 0.24 2.88 0.12 3.18 c 0.765 0.84 1.23 1.905 1.23 3.225 c 0 4.605 -2.805 5.625 -5.475 5.925 c 0.435 0.375 0.81 1.095 0.81 2.22 c 0 1.605 -0.015 2.895 -0.015 3.3 c 0 0.315 0.225 0.69 0.825 0.57 A 12.02 12.02 0 0 0 24 12 c 0 -6.63 -5.37 -12 -12 -12 z"
            )
        }.getOrNull()

        val githubBtn = iconButton("GitHub", "https://github.com/Prathamapra", 0) { canvas, w, h, tint ->
            val src = githubPath ?: return@iconButton
            val scaled = Path(src)
            val matrix = Matrix()
            matrix.setScale(w / 24f, h / 24f)
            scaled.transform(matrix)
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = tint
                style = Paint.Style.FILL
            }
            canvas.drawPath(scaled, paint)
        }

        row.addView(instagramBtn)
        row.addView(githubBtn)
        return row
    }

    private fun createCarouselSection(title: String, adapter: MediaAdapter): LinearLayout {
        val section = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(UiHelpers.dp(this@MainActivity, 14), 0, 0, UiHelpers.dp(this@MainActivity, 18))
        }
        val heading = TextView(this).apply {
            if (UiHelpers.IS_NOTHING_THEME) {
                val label = "●  ${title.uppercase(Locale.US)}"
                text = android.text.SpannableString(label).apply {
                    setSpan(
                        android.text.style.ForegroundColorSpan(Color.parseColor(UiHelpers.COLOR_ACCENT)),
                        0,
                        1,
                        android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
                    )
                }
            } else {
                text = title
            }
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (UiHelpers.IS_NOTHING_THEME) 12.5f else 16.5f)
            setTypeface(UiHelpers.headingTypeface(), Typeface.BOLD)
            letterSpacing = if (UiHelpers.IS_NOTHING_THEME) 0.1f else 0f
            setPadding(0, 0, UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 10))
        }
        val rv = RecyclerView(this).apply {
            layoutManager = LinearLayoutManager(this@MainActivity, LinearLayoutManager.HORIZONTAL, false)
            this.adapter = adapter
            clipToPadding = false
            setPadding(0, 0, UiHelpers.dp(this@MainActivity, 14), 0)
            isNestedScrollingEnabled = false
        }
        section.addView(heading)
        section.addView(rv)
        return section
    }

    private fun bindHero(item: MediaItem) {
        heroItem = item
        heroTitle.text = item.title
        val parts = listOfNotNull(
            item.year?.toString(),
            item.genres.take(2).joinToString(", ").takeIf { it.isNotEmpty() },
            item.rating?.let { String.format(Locale.US, "★ %.1f", it) }
        )
        heroMeta.text = parts.joinToString(" · ")
        heroSynopsis.text = item.synopsis ?: "Stream ad-free across 7 servers or download directly to your phone."
        val saved = userStore.isSaved(item.imdbId)
        heroSaveBtn.text = UiHelpers.formatHeading(if (saved) "✓ Saved" else "+ Watchlist")
        val fallback = "https://images.metahub.space/background/medium/${item.imdbId}/img"
        posterLoader.load(item.backdropUrl ?: item.posterUrl, fallback, heroBackdrop)
    }

    private fun loadHomeData(forceRefresh: Boolean) {
        repo.runAsync({
            val movies = repo.fetchLiveCatalog("trending", "movie", forceRefresh)
            val tv = repo.fetchLiveCatalog("trending", "tv", forceRefresh)
            val anime = repo.fetchAnimeCatalog("trending", null, null, 20, forceRefresh)
            val top = repo.fetchLiveCatalog("top_rated", "movie", forceRefresh)
            listOf(movies, tv, anime, top)
        }) { bundles ->
            val movies = bundles[0]
            val tv = bundles[1]
            val anime = bundles[2]
            val top = bundles[3]
            if (movies.isNotEmpty()) {
                bindHero(movies.first())
                trendingMoviesAdapter.submitList(movies.take(15))
            }
            if (tv.isNotEmpty()) trendingTvAdapter.submitList(tv.take(15))
            if (anime.isNotEmpty()) trendingAnimeAdapter.submitList(anime.take(15))
            if (top.isNotEmpty()) topRatedAdapter.submitList(top.take(15))
            homeSwipe.isRefreshing = false
        }
    }

    // ==================== DISCOVER TAB ====================

    private fun buildDiscoverTab(): LinearLayout {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 8), UiHelpers.dp(this@MainActivity, 14), 0)
        }
        discoverFiltersContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }
        discoverStatusText = TextView(this).apply {
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT_MUTED))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(0, UiHelpers.dp(this@MainActivity, 6), 0, UiHelpers.dp(this@MainActivity, 6))
        }
        discoverProgress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            isIndeterminate = true
            visibility = View.GONE
            progressTintList = ColorStateList.valueOf(Color.parseColor(UiHelpers.COLOR_ACCENT))
        }
        discoverAdapter = MediaAdapter(posterLoader, isHorizontal = false, onClick = ::openPlayer)
        val rv = RecyclerView(this).apply {
            layoutManager = GridLayoutManager(this@MainActivity, 3)
            adapter = discoverAdapter
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
        }

        root.addView(discoverFiltersContainer)
        root.addView(discoverProgress)
        root.addView(discoverStatusText)
        root.addView(rv)
        renderDiscoverChips()
        return root
    }

    private fun renderDiscoverChips() {
        discoverFiltersContainer.removeAllViews()

        val row1 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        listOf("movie" to "Movies", "tv" to "TV Shows").forEach { (id, label) ->
            row1.addView(UiHelpers.makeChipButton(this, label, discoverType == id) {
                discoverType = id
                renderDiscoverChips()
                loadDiscoverData(false)
            })
        }
        listOf("trending" to "Trending", "top_rated" to "Top Rated", "new_releases" to "Recent").forEach { (id, label) ->
            row1.addView(UiHelpers.makeChipButton(this, label, discoverFeed == id && discoverLang == "All" && discoverRegion == "all") {
                discoverFeed = id
                discoverLang = "All"
                discoverRegion = "all"
                renderDiscoverChips()
                loadDiscoverData(false)
            })
        }
        discoverFiltersContainer.addView(HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            setPadding(0, 0, 0, UiHelpers.dp(this@MainActivity, 8))
            addView(row1)
        })

        val row2 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        listOf("All", "English", "Hindi", "Tamil", "Telugu", "Malayalam", "Korean", "Japanese", "Spanish", "French").forEach { lang ->
            row2.addView(UiHelpers.makeChipButton(this, lang, discoverLang == lang) {
                discoverLang = lang
                if (lang != "All") discoverRegion = "all"
                renderDiscoverChips()
                loadDiscoverData(false)
            })
        }
        discoverFiltersContainer.addView(HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            setPadding(0, 0, 0, UiHelpers.dp(this@MainActivity, 8))
            addView(row2)
        })

        val row3 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        listOf(
            "all" to "All Regions",
            "south-asia" to "India / South Asia",
            "east-asia" to "East Asia",
            "europe" to "Europe",
            "latin-america" to "Latin America"
        ).forEach { (id, label) ->
            row3.addView(UiHelpers.makeChipButton(this, label, discoverRegion == id) {
                discoverRegion = id
                if (id != "all") discoverLang = "All"
                renderDiscoverChips()
                loadDiscoverData(false)
            })
        }
        discoverFiltersContainer.addView(HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            addView(row3)
        })
    }

    private fun loadDiscoverData(forceRefresh: Boolean) {
        discoverProgress.visibility = View.VISIBLE
        discoverStatusText.text = "Loading catalog on device..."
        repo.runAsync({
            if (discoverLang != "All" || discoverRegion != "all") {
                repo.fetchRegionalCatalog(
                    language = if (discoverLang == "All") null else discoverLang,
                    region = if (discoverRegion == "all") null else discoverRegion,
                    mediaType = discoverType,
                    forceRefresh = forceRefresh
                )
            } else {
                repo.fetchLiveCatalog(discoverFeed, discoverType, forceRefresh)
            }
        }) { items ->
            discoverProgress.visibility = View.GONE
            discoverAdapter.submitList(items)
            discoverStatusText.text = if (items.isEmpty()) "No titles matched this filter" else "${items.size} titles cached locally"
        }
    }

    // ==================== ANIME TAB ====================

    private fun buildAnimeTab(): LinearLayout {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 8), UiHelpers.dp(this@MainActivity, 14), 0)
        }
        animeFiltersContainer = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        animeStatusText = TextView(this).apply {
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT_MUTED))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(0, UiHelpers.dp(this@MainActivity, 6), 0, UiHelpers.dp(this@MainActivity, 6))
        }
        animeProgress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            isIndeterminate = true
            visibility = View.GONE
            progressTintList = ColorStateList.valueOf(Color.parseColor(UiHelpers.COLOR_ACCENT))
        }
        animeAdapter = MediaAdapter(posterLoader, isHorizontal = false, onClick = ::openPlayer)
        val rv = RecyclerView(this).apply {
            layoutManager = GridLayoutManager(this@MainActivity, 3)
            adapter = animeAdapter
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
        }
        root.addView(animeFiltersContainer)
        root.addView(animeProgress)
        root.addView(animeStatusText)
        root.addView(rv)
        renderAnimeChips()
        animeAdapter.submitList(CuratedCatalog.SEED_ANIME)
        return root
    }

    private fun renderAnimeChips() {
        animeFiltersContainer.removeAllViews()
        val row1 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        listOf("trending" to "Trending", "popular" to "Popular", "top_rated" to "Top Rated", "airing" to "Airing Now").forEach { (id, label) ->
            row1.addView(UiHelpers.makeChipButton(this, label, animeFeed == id) {
                animeFeed = id
                renderAnimeChips()
                loadAnimeData(false)
            })
        }
        animeFiltersContainer.addView(HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            setPadding(0, 0, 0, UiHelpers.dp(this@MainActivity, 8))
            addView(row1)
        })

        val row2 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        listOf("All", "Action", "Adventure", "Comedy", "Drama", "Fantasy", "Horror", "Mystery", "Romance", "Sci-Fi").forEach { g ->
            row2.addView(UiHelpers.makeChipButton(this, g, animeGenre == g) {
                animeGenre = g
                renderAnimeChips()
                loadAnimeData(false)
            })
        }
        animeFiltersContainer.addView(HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            addView(row2)
        })
    }

    private fun loadAnimeData(forceRefresh: Boolean) {
        animeProgress.visibility = View.VISIBLE
        animeStatusText.text = "Fetching AniList directly..."
        repo.runAsync({
            repo.fetchAnimeCatalog(animeFeed, animeGenre, null, 30, forceRefresh)
        }) { items ->
            animeProgress.visibility = View.GONE
            if (items.isNotEmpty()) {
                animeAdapter.submitList(items)
                animeStatusText.text = "${items.size} anime cached locally"
            } else {
                animeStatusText.text = "Showing curated anime"
            }
        }
    }

    // ==================== SEARCH TAB ====================

    private fun buildSearchTab(): LinearLayout {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 8), UiHelpers.dp(this@MainActivity, 14), 0)
        }

        val searchRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        searchInput = EditText(this).apply {
            hint = "Search movies, TV shows, or anime..."
            setHintTextColor(Color.parseColor(UiHelpers.COLOR_HINT))
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            isSingleLine = true
            imeOptions = EditorInfo.IME_ACTION_SEARCH
            inputType = InputType.TYPE_CLASS_TEXT
            background = UiHelpers.roundedBg(UiHelpers.COLOR_SURFACE, UiHelpers.btnRadiusDp(), this@MainActivity, UiHelpers.COLOR_BORDER)
            setPadding(UiHelpers.dp(this@MainActivity, 12), UiHelpers.dp(this@MainActivity, 10), UiHelpers.dp(this@MainActivity, 12), UiHelpers.dp(this@MainActivity, 10))
            layoutParams = LinearLayout.LayoutParams(0, UiHelpers.dp(this@MainActivity, 44), 1f).apply {
                setMargins(0, 0, UiHelpers.dp(this@MainActivity, 8), 0)
            }
            setOnEditorActionListener { _, actionId, event ->
                if (actionId == EditorInfo.IME_ACTION_SEARCH || (event != null && event.keyCode == KeyEvent.KEYCODE_ENTER)) {
                    performSearch()
                    true
                } else false
            }
        }
        val searchBtn = Button(this).apply {
            text = UiHelpers.formatHeading("Search")
            isAllCaps = false
            setTextColor(Color.WHITE)
            setTypeface(UiHelpers.headingTypeface(), Typeface.BOLD)
            textSize = if (UiHelpers.IS_NOTHING_THEME) 12f else 13f
            background = UiHelpers.roundedBg(UiHelpers.COLOR_ACCENT, UiHelpers.btnRadiusDp(), this@MainActivity)
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, UiHelpers.dp(this@MainActivity, 44))
            setOnClickListener { performSearch() }
        }
        searchRow.addView(searchInput)
        searchRow.addView(searchBtn)

        // Direct ID Launch Row
        val idRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, UiHelpers.dp(this@MainActivity, 8), 0, 0)
        }
        directIdInput = EditText(this).apply {
            hint = "Direct ID: tt1375666, al-21, or tmdb:27205"
            setHintTextColor(Color.parseColor(UiHelpers.COLOR_HINT))
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            isSingleLine = true
            background = UiHelpers.roundedBg(UiHelpers.COLOR_SURFACE, UiHelpers.btnRadiusDp(), this@MainActivity, UiHelpers.COLOR_BORDER)
            setPadding(UiHelpers.dp(this@MainActivity, 10), UiHelpers.dp(this@MainActivity, 8), UiHelpers.dp(this@MainActivity, 10), UiHelpers.dp(this@MainActivity, 8))
            layoutParams = LinearLayout.LayoutParams(0, UiHelpers.dp(this@MainActivity, 38), 1f).apply {
                setMargins(0, 0, UiHelpers.dp(this@MainActivity, 8), 0)
            }
        }
        val openIdBtn = Button(this).apply {
            text = UiHelpers.formatHeading("Stream ID")
            isAllCaps = false
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT))
            setTypeface(UiHelpers.headingTypeface(), Typeface.BOLD)
            textSize = if (UiHelpers.IS_NOTHING_THEME) 11f else 12f
            background = UiHelpers.roundedBg(UiHelpers.COLOR_SURFACE, UiHelpers.btnRadiusDp(), this@MainActivity, UiHelpers.COLOR_BORDER)
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, UiHelpers.dp(this@MainActivity, 38))
            setOnClickListener { launchDirectId() }
        }
        idRow.addView(directIdInput)
        idRow.addView(openIdBtn)

        searchProgress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            isIndeterminate = true
            visibility = View.GONE
            progressTintList = ColorStateList.valueOf(Color.parseColor(UiHelpers.COLOR_ACCENT))
        }
        searchStatusText = TextView(this).apply {
            text = "Searches IMDb, Cinemeta, and AniList straight from your device"
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT_MUTED))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(0, UiHelpers.dp(this@MainActivity, 8), 0, UiHelpers.dp(this@MainActivity, 8))
        }

        searchAdapter = MediaAdapter(posterLoader, isHorizontal = false, onClick = ::openPlayer)
        val rv = RecyclerView(this).apply {
            layoutManager = GridLayoutManager(this@MainActivity, 3)
            adapter = searchAdapter
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
        }

        root.addView(searchRow)
        root.addView(idRow)
        root.addView(searchProgress)
        root.addView(searchStatusText)
        root.addView(rv)
        return root
    }

    private fun performSearch() {
        val q = searchInput.text?.toString()?.trim().orEmpty()
        if (q.length < 2) {
            Toast.makeText(this, "Enter at least 2 characters", Toast.LENGTH_SHORT).show()
            return
        }
        searchProgress.visibility = View.VISIBLE
        searchStatusText.text = "Searching directly from device..."
        repo.runAsync({ repo.searchAll(q) }) { results ->
            searchProgress.visibility = View.GONE
            searchAdapter.submitList(results)
            searchStatusText.text = if (results.isEmpty()) "No matches found for \"$q\"" else "${results.size} results"
        }
    }

    private fun launchDirectId() {
        val raw = directIdInput.text?.toString()?.trim().orEmpty()
        if (raw.isEmpty()) return
        val lower = raw.lowercase(Locale.US)
        when {
            lower.startsWith("al-") || lower.all { it.isDigit() } -> {
                val alId = lower.removePrefix("al-")
                openPlayer(
                    MediaItem(
                        imdbId = "al-$alId",
                        anilistId = alId,
                        mediaType = "anime",
                        title = "Anime #$alId"
                    )
                )
            }
            lower.startsWith("tmdb:") -> {
                val tid = lower.removePrefix("tmdb:").filter { it.isDigit() }
                if (tid.isNotEmpty()) {
                    openPlayer(MediaItem(imdbId = "tmdb-$tid", tmdbId = tid, mediaType = "movie", title = "TMDB #$tid"))
                }
            }
            lower.startsWith("tt") -> {
                openPlayer(MediaItem(imdbId = lower, mediaType = "movie", title = "IMDb Feature ($lower)"))
            }
            else -> Toast.makeText(this, "Use tt..., al-..., or tmdb:...", Toast.LENGTH_SHORT).show()
        }
    }

    // ==================== LIBRARY / DOWNLOADS / CACHE TAB ====================

    private fun buildLibraryTab(): ScrollView {
        val scroll = ScrollView(this)
        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 10), UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 24))
        }

        // Device Downloads Card
        val dlCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = UiHelpers.roundedBg(UiHelpers.COLOR_SURFACE, UiHelpers.cardRadiusDp(), this@MainActivity, UiHelpers.COLOR_BORDER)
            setPadding(UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 14))
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
                setMargins(0, 0, 0, UiHelpers.dp(this@MainActivity, 16))
            }
        }
        val dlHeader = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val dlTitle = TextView(this).apply {
            text = UiHelpers.formatHeading("Device Downloads")
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (UiHelpers.IS_NOTHING_THEME) 13.5f else 15.5f)
            setTypeface(UiHelpers.headingTypeface(), Typeface.BOLD)
            letterSpacing = if (UiHelpers.IS_NOTHING_THEME) 0.08f else 0f
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val openSysDl = TextView(this).apply {
            text = "Open Files App →"
            setTextColor(Color.parseColor(UiHelpers.COLOR_ACCENT))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTypeface(UiHelpers.headingTypeface(), Typeface.BOLD)
            setOnClickListener {
                runCatching { startActivity(Intent(DownloadManager.ACTION_VIEW_DOWNLOADS)) }
            }
        }
        dlHeader.addView(dlTitle)
        dlHeader.addView(openSysDl)

        libraryDownloadsList = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, UiHelpers.dp(this@MainActivity, 8), 0, 0)
        }
        dlCard.addView(dlHeader)
        dlCard.addView(libraryDownloadsList)
        body.addView(dlCard)

        // Watchlist Carousel
        libraryWatchlistAdapter = MediaAdapter(posterLoader, isHorizontal = true, onClick = ::openPlayer)
        libraryWatchlistSection = createCarouselSection("My Watchlist", libraryWatchlistAdapter)
        libraryWatchlistSection.setPadding(0, 0, 0, UiHelpers.dp(this@MainActivity, 16))
        body.addView(libraryWatchlistSection)

        // History Carousel
        libraryHistoryAdapter = MediaAdapter(posterLoader, isHorizontal = true, onClick = ::openPlayer)
        libraryHistorySection = createCarouselSection("Recently Watched", libraryHistoryAdapter)
        libraryHistorySection.setPadding(0, 0, 0, UiHelpers.dp(this@MainActivity, 16))
        body.addView(libraryHistorySection)

        // Cache & Ad-Blocker Stats Card
        val statsCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = UiHelpers.roundedBg(UiHelpers.COLOR_SURFACE, UiHelpers.cardRadiusDp(), this@MainActivity, UiHelpers.COLOR_BORDER)
            setPadding(UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 14), UiHelpers.dp(this@MainActivity, 14))
        }
        val statsTitle = TextView(this).apply {
            text = UiHelpers.formatHeading("On-Device Cache & Ad Blocker")
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (UiHelpers.IS_NOTHING_THEME) 13f else 15f)
            setTypeface(UiHelpers.headingTypeface(), Typeface.BOLD)
            letterSpacing = if (UiHelpers.IS_NOTHING_THEME) 0.08f else 0f
        }
        libraryStatsText = TextView(this).apply {
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT_MUTED))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setPadding(0, UiHelpers.dp(this@MainActivity, 6), 0, UiHelpers.dp(this@MainActivity, 12))
        }
        val clearRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val clearCacheBtn = Button(this).apply {
            text = "Clear Disk Cache"
            isAllCaps = false
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT))
            textSize = 12f
            background = UiHelpers.roundedBg(UiHelpers.COLOR_BG, UiHelpers.btnRadiusDp(), this@MainActivity, UiHelpers.COLOR_BORDER)
            setPadding(UiHelpers.dp(this@MainActivity, 12), 0, UiHelpers.dp(this@MainActivity, 12), 0)
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, UiHelpers.dp(this@MainActivity, 38)).apply {
                setMargins(0, 0, UiHelpers.dp(this@MainActivity, 8), 0)
            }
            setOnClickListener {
                repo.diskCache.clearAll()
                posterLoader.clearAll()
                refreshLibraryAndContinue()
                Toast.makeText(this@MainActivity, "On-device cache cleared", Toast.LENGTH_SHORT).show()
            }
        }
        val clearHistBtn = Button(this).apply {
            text = "Clear Watch History"
            isAllCaps = false
            setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT))
            textSize = 12f
            background = UiHelpers.roundedBg(UiHelpers.COLOR_BG, 4, this@MainActivity, UiHelpers.COLOR_BORDER)
            setPadding(UiHelpers.dp(this@MainActivity, 12), 0, UiHelpers.dp(this@MainActivity, 12), 0)
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, UiHelpers.dp(this@MainActivity, 38))
            setOnClickListener {
                userStore.clearHistory()
                refreshLibraryAndContinue()
            }
        }
        clearRow.addView(clearCacheBtn)
        clearRow.addView(clearHistBtn)

        statsCard.addView(statsTitle)
        statsCard.addView(libraryStatsText)
        statsCard.addView(clearRow)
        body.addView(statsCard)

        body.addView(
            createSocialLinksCard().apply {
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    setMargins(0, UiHelpers.dp(this@MainActivity, 16), 0, 0)
                }
            }
        )

        scroll.addView(body)
        return scroll
    }

    private fun refreshLibraryAndContinue() {
        val history = userStore.getHistory()
        if (history.isNotEmpty()) {
            continueSection.visibility = View.VISIBLE
            continueAdapter.submitList(history)
            libraryHistorySection.visibility = View.VISIBLE
            libraryHistoryAdapter.submitList(history)
        } else {
            continueSection.visibility = View.GONE
            libraryHistorySection.visibility = View.GONE
        }

        val watchlist = userStore.getWatchlist()
        if (watchlist.isNotEmpty()) {
            libraryWatchlistSection.visibility = View.VISIBLE
            libraryWatchlistAdapter.submitList(watchlist)
        } else {
            libraryWatchlistSection.visibility = View.GONE
        }

        // Refresh downloads list from Android DownloadManager
        libraryDownloadsList.removeAllViews()
        val downloads = UiHelpers.queryDeviceDownloads(this)
        if (downloads.isEmpty()) {
            libraryDownloadsList.addView(TextView(this).apply {
                text = "No downloads yet. Tap Download inside any movie or episode to save straight to your phone."
                setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT_MUTED))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            })
        } else {
            downloads.take(8).forEach { rec ->
                val row = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    background = UiHelpers.roundedBg(UiHelpers.COLOR_BG, 4, this@MainActivity, UiHelpers.COLOR_BORDER)
                    setPadding(UiHelpers.dp(this@MainActivity, 10), UiHelpers.dp(this@MainActivity, 8), UiHelpers.dp(this@MainActivity, 10), UiHelpers.dp(this@MainActivity, 8))
                    layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
                        setMargins(0, UiHelpers.dp(this@MainActivity, 6), 0, 0)
                    }
                    setOnClickListener { UiHelpers.openDownloadedFile(this@MainActivity, rec) }
                }
                val infoCol = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                }
                infoCol.addView(TextView(this).apply {
                    text = rec.title
                    setTextColor(Color.parseColor(UiHelpers.COLOR_TEXT))
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                    isSingleLine = true
                    ellipsize = TextUtils.TruncateAt.END
                })
                infoCol.addView(TextView(this).apply {
                    text = rec.statusText
                    setTextColor(Color.parseColor(if (rec.isSuccessful) UiHelpers.COLOR_TEXT else UiHelpers.COLOR_TEXT_MUTED))
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                })
                row.addView(infoCol)
                row.addView(TextView(this).apply {
                    text = if (rec.isSuccessful) "Open" else "Status"
                    setTextColor(Color.parseColor(UiHelpers.COLOR_ACCENT))
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                    setTypeface(UiHelpers.headingTypeface(), Typeface.BOLD)
                })
                libraryDownloadsList.addView(row)
            }
        }

        val totalMb = (repo.diskCache.totalBytes() + posterLoader.totalBytes()) / (1024.0 * 1024.0)
        libraryStatsText.text = String.format(
            Locale.US,
            "Cached catalog & posters on phone: %.2f MB · Ad/tracker requests blocked this session: %d",
            totalMb,
            AdBlocker.blockedCounter.get()
        )
    }
}
