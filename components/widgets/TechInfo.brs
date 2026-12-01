sub init()
    m.top.findNode("tick").observeField("fire", "Refresh")
    m.stalls = 0
    m.lastState = ""
    labels = ["Resolução", "Taxa do canal", "Sua conexão", "Formato", "Travadas"]
    g = m.top.findNode("rows")
    m.vals = []
    for i = 0 to labels.Count() - 1
        k = g.createChild("Label")
        k.translation = [0, i * 40]
        k.text = labels[i]
        k.color = "0x8A90A2FF"
        k.font = MkFont("pkg:/fonts/Inter-Regular.otf", 22)
        v = g.createChild("Label")
        v.translation = [200, i * 40]
        v.width = 336
        v.color = "0xFFFFFFFF"
        v.font = MkFont("pkg:/fonts/Poppins-SemiBold.ttf", 22)
        m.vals.Push(v)
    end for
end sub

function MkFont(uri as String, size as Integer) as Object
    f = CreateObject("roSGNode", "Font")
    f.uri = uri
    f.size = size
    return f
end function

sub OnOpen()
    t = m.top.findNode("tick")
    v = m.top.video
    if m.top.open and v <> invalid
        if m.watching = invalid or not m.watching.isSameNode(v)
            if m.watching <> invalid then m.watching.unobserveField("state")
            v.observeField("state", "OnState")
            m.watching = v
            m.stalls = 0
        end if
        m.top.visible = true
        Refresh()
        t.control = "start"
    else
        m.top.visible = false
        t.control = "stop"
    end if
end sub

' conta travadas (buffering depois de já estar tocando)
sub OnState()
    st = m.watching.state
    if st = "buffering" and m.lastState = "playing" then m.stalls = m.stalls + 1
    m.lastState = st
end sub

function Mbps(bps as Dynamic) as String
    if bps = invalid or bps <= 0 then return "—"
    v = bps / 1000000.0
    if v >= 10 then return Int(v).ToStr() + " Mbps"
    return Str(Int(v * 10) / 10.0).Trim().Replace(".", ",") + " Mbps"
end function

function ResName(h as Integer) as String
    if h >= 2000 then return "4K"
    if h >= 1000 then return "Full HD"
    if h >= 700 then return "HD"
    if h > 0 then return "SD"
    return ""
end function

function Codec(s as String) as String
    l = LCase(s)
    if Instr(1, l, "hevc") > 0 or Instr(1, l, "h265") > 0 then return "H.265"
    if Instr(1, l, "avc") > 0 or Instr(1, l, "h264") > 0 or Instr(1, l, "mpeg4 10") > 0 then return "H.264"
    if Instr(1, l, "mpeg2") > 0 then return "MPEG-2"
    if s = "" then return "—"
    return UCase(s)
end function

sub Refresh()
    v = m.top.video
    if v = invalid then return
    ' resolução: segmento em reprodução (HLS) ou o último baixado
    w = 0 : h = 0 : segBps = 0
    for each f in ["streamingSegment", "downloadedSegment"]
        sg = v.getField(f)
        if type(sg) = "roAssociativeArray"
            if h = 0 and sg.height <> invalid then w = sg.width : h = sg.height
            if segBps = 0 and sg.segBitrateBps <> invalid then segBps = sg.segBitrateBps
        end if
    end for
    si = v.streamInfo
    meas = 0
    if type(si) = "roAssociativeArray"
        if segBps = 0 and si.streamBitrate <> invalid then segBps = si.streamBitrate
        if si.measuredBitrate <> invalid then meas = si.measuredBitrate
    end if
    if h > 0 then res = w.ToStr() + " × " + h.ToStr() + "  ·  " + ResName(h) else res = "—"
    m.vals[0].text = res
    m.vals[1].text = Mbps(segBps)
    m.vals[2].text = Mbps(meas)
    fmt = Codec(S2(v.videoFormat))
    af = S2(v.audioFormat)
    if af <> "" then fmt = fmt + " / " + UCase(af)
    m.vals[3].text = fmt
    if m.stalls = 1 then m.vals[4].text = "1 vez" else m.vals[4].text = m.stalls.ToStr() + " vezes"
    vd = m.top.findNode("verdict")
    if meas > 0 and segBps > 0 and meas < segBps * 1.3
        vd.text = "Conexão no limite para este canal: pode travar."
        vd.color = "0xFFC533FF"
    else if m.stalls >= 3
        vd.text = "Travando bastante: provável problema no canal."
        vd.color = "0xFF6B6BFF"
    else if meas > 0
        vd.text = "Tudo certo com o sinal."
        vd.color = "0x59D499FF"
    else
        vd.text = ""
    end if
end sub

function S2(x as Dynamic) as String
    if x = invalid then return ""
    if type(x) = "roString" or type(x) = "String" then return x
    return ""
end function
