sub init()
    m.seasons = m.top.findNode("seasons")
    m.episodes = m.top.findNode("episodes")
    m.status = m.top.findNode("status")
    m.area = "seasons"
    m.seasons.observeField("itemFocused", "OnSeasonFocused")
    m.episodes.observeField("itemSelected", "OnEpisodeSelected")
    UpdateHints()
end sub

sub UpdateHints()
    favText = "Favoritar série"
    if m.compact <> invalid and FavSet("series")[FavIdOf(m.compact)] = true then favText = "Remover dos favoritos"
    m.top.findNode("hints").hints = [{ k: "lr", t: "Temporadas / episódios" }, { k: "ok", t: "Assistir" }, { k: "star", t: favText }, { k: "back", t: "Voltar" }]
end sub

sub OnParams()
    p = m.top.params
    m.top.findNode("title").text = p.title
    m.top.findNode("poster").uri = p.poster
    m.top.findNode("backdrop").uri = p.poster
    m.compact = p.compact
    UpdateHints()
    m.task = RunTask({ cmd: "seriesinfo", seriesId: p.seriesId }, "OnInfo")
end sub

sub OnActive()
    if not m.top.active then return
    if m.area = "episodes" then m.episodes.setFocus(true) else m.seasons.setFocus(true)
end sub

sub OnInfo(ev as Object)
    res = ev.getData()
    if not res.ok
        m.status.text = res.error
        return
    end if
    d = res.data
    m.top.findNode("plot").text = d.plot
    meta = []
    if d.year <> "" then meta.Push(d.year)
    if d.genre <> "" then meta.Push(d.genre)
    root = ev.getRoSGNode().content
    meta.Push(root.getChildCount().ToStr() + " temporada(s)")
    m.top.findNode("meta").text = meta.Join("   ·   ")
    if root.getChildCount() = 0
        m.status.text = "Nenhum episódio disponível."
        return
    end if
    m.status.visible = false
    m.seasons.content = root
    m.episodes.content = root.getChild(0)
end sub

sub OnSeasonFocused()
    if m.seasons.content = invalid then return
    season = m.seasons.content.getChild(m.seasons.itemFocused)
    if season <> invalid then m.episodes.content = season
end sub

sub OnEpisodeSelected()
    Navigate({ action: "push", screen: "PlayerScreen", params: { list: m.episodes.content, index: m.episodes.itemSelected, startAt: -1 } })
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    if key = "options" and m.compact <> invalid and m.compact <> ""
        ToggleFav("series", m.compact)
        UpdateHints()
        return true
    end if
    if key = "right" and m.seasons.hasFocus() and m.episodes.content <> invalid
        m.area = "episodes"
        m.episodes.setFocus(true)
        return true
    else if key = "left" and m.episodes.hasFocus()
        m.area = "seasons"
        m.seasons.setFocus(true)
        return true
    end if
    return false
end function
