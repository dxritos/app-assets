sub Main()
    screen = CreateObject("roSGScreen")
    port = CreateObject("roMessagePort")
    screen.setMessagePort(port)
    m.global = screen.getGlobalNode()
    m.global.addField("exitApp", "boolean", true)
    m.global.observeField("exitApp", port)
    screen.CreateScene("MainScene")
    screen.show()
    while true
        msg = wait(0, port)
        t = type(msg)
        if t = "roSGScreenEvent" and msg.isScreenClosed() then return
        if t = "roSGNodeEvent" and msg.getField() = "exitApp" and msg.getData() = true
            screen.close()
            return
        end if
    end while
end sub
