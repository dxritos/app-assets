' Lista de categorias (esquerda) + grade de canais/filmes/séries (direita).
sub init()
    m.cats = m.top.findNode("cats")
    m.grid = m.top.findNode("grid")
    m.status = m.top.findNode("status")
    m.catTitle = m.top.findNode("catTitle")
    m.count = m.top.findNode("count")
    m.debounce = m.top.findNode("debounce")
    m.area = "cats"
    m.loadedCat = -1
    m.seq = 0
    m.cats.observeField("itemFocused", "OnCatFocused")
    m.grid.observeField("itemSelected", "OnItemSelected")
    m.debounce.observeField("fire", "OnDebounce")
end sub

sub OnParams()
    m.kind = m.top.params.kind
    titles = { live: "TV AO VIVO", vod: "FILMES", series: "SÉRIES", m3u: "MINHA LISTA" }
    m.top.findNode("section").text = titles[m.kind]
    hint = "◀ ▶ navegar     OK assistir     VOLTAR sair"
    if m.kind = "m3u" then hint = hint + "     ✱ sair da conta"
    if m.kind = "series" then hint = "◀ ▶ navegar     OK ver episódios     VOLTAR sair"
    m.top.findNode("hint").text = hint

    if m.kind = "vod" or m.kind = "series"
        m.grid.numColumns = 6
        m.grid.numRows = 2
        m.grid.itemSize = [190, 340]
        m.grid.itemSpacing = [20, 30]
    else
        m.grid.numColumns = 4
        m.grid.numRows = 3
        m.grid.itemSize = [280, 230]
        m.grid.itemSpacing = [24, 30]
    end if

    if m.kind = "m3u"
        SetCats(m.global.m3u)
    else
        SetStatus("Carregando categorias...")
        m.catTask = RunTask({ cmd: "categories", kind: m.kind }, "OnCats")
    end if
end sub

sub OnActive()
    if not m.top.active then return
    if m.area = "grid" then m.grid.setFocus(true) else m.cats.setFocus(true)
end sub

sub OnCats(ev as Object)
    res = ev.getData()
    if res.ok then SetCats(ev.getRoSGNode().content) else SetStatus(res.error)
end sub

sub SetCats(root as Object)
    if root = invalid or root.getChildCount() = 0
        SetStatus("Nenhuma categoria encontrada.")
        return
    end if
    m.cats.content = root
    LoadCategory(0)
end sub

sub OnCatFocused()
    m.pendingCat = m.cats.itemFocused
    m.debounce.control = "stop"
    m.debounce.control = "start"
end sub

sub OnDebounce()
    LoadCategory(m.pendingCat)
end sub

sub LoadCategory(i as Integer)
    if i = m.loadedCat or m.cats.content = invalid then return
    cat = m.cats.content.getChild(i)
    if cat = invalid then return
    m.loadedCat = i
    m.catTitle.text = cat.title
    if m.kind = "m3u"
        SetGrid(cat)
    else
        m.grid.content = CreateObject("roSGNode", "ContentNode")
        m.count.text = ""
        SetStatus("Carregando...")
        m.seq = m.seq + 1
        m.itemTask = RunTask({ cmd: "streams", kind: m.kind, categoryId: cat.id, seq: m.seq }, "OnItems")
    end if
end sub

sub OnItems(ev as Object)
    res = ev.getData()
    if res.seq <> m.seq then return
    if res.ok then SetGrid(ev.getRoSGNode().content) else SetStatus(res.error)
end sub

sub SetGrid(node as Object)
    m.grid.content = node
    n = node.getChildCount()
    m.count.text = n.ToStr() + " itens"
    if n = 0 then SetStatus("Nenhum item nesta categoria.") else m.status.visible = false
end sub

sub SetStatus(t as String)
    m.status.text = t
    m.status.visible = true
end sub

sub OnItemSelected()
    list = m.grid.content
    idx = m.grid.itemSelected
    item = list.getChild(idx)
    if item = invalid then return
    if m.kind = "series"
        Navigate({ action: "push", screen: "EpisodesScreen", params: { seriesId: item.id, title: item.title, poster: item.HDPosterUrl } })
    else
        Navigate({ action: "push", screen: "PlayerScreen", params: { list: list, index: idx } })
    end if
end sub

sub ShowOptions()
    d = CreateObject("roSGNode", "StandardMessageDialog")
    d.title = "Opções"
    d.message = ["Deseja sair desta lista e entrar com outra conta?"]
    d.buttons = ["Sair da conta", "Cancelar"]
    d.observeField("buttonSelected", "OnOptionsButton")
    m.dialog = d
    m.top.getScene().dialog = d
end sub

sub OnOptionsButton()
    sel = m.dialog.buttonSelected
    m.dialog.close = true
    if sel = 0 then Navigate({ action: "logout" })
end sub

function onKeyEvent(key as String, press as Boolean) as Boolean
    if not press then return false
    if key = "right" and m.cats.hasFocus() and m.grid.content <> invalid and m.grid.content.getChildCount() > 0
        m.area = "grid"
        m.grid.setFocus(true)
        return true
    else if key = "left" and m.grid.hasFocus()
        m.area = "cats"
        m.cats.setFocus(true)
        return true
    else if key = "options"
        ShowOptions()
        return true
    end if
    return false
end function
