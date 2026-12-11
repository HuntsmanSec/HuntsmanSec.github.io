---
title: "Hunting NemesIIS (CVE-2026-142748) with KQL"
date: 2026-12-11
permalink: /soc-notes/nemesiis-kql-hunt/
tags: [soc, threat-hunting, kql, defender-xdr, sentinel, iis, cve-2026-142748, dfir]
status: Detection query
excerpt: NemesIIS went from patch to exploitation in about a day. This is the Defender XDR and Sentinel query we built from Huntress's endpoint IOCs, what our hits looked like, and what to do if yours light up.
---

## What happened

NemesIIS (CVE-2026-142748) is a pre-auth remote code execution bug in classic ASP.NET on IIS. Microsoft shipped the .NET Framework fix on **December 8, 2026**. Huntress saw it being exploited on **December 9**. That is **about a day between patch and real attacks**.

One crafted, unauthenticated request makes IIS compile a page as VB.NET with the attacker's code inside it. The code runs as the application pool account, which can be **NETWORK SERVICE or SYSTEM**. ASP.NET Core is not affected.

We turned the Huntress endpoint IOCs into an advanced hunting query and ran it across the environments we monitor. One of them lit up.

## What our hits looked like

A few details were different from the published examples. If you copy IOCs word for word, these are the ones that could slip past you.

The echo marker was `NEMESIIS` followed by a random string, like `NEMESIIS20plu00`. It was not the `NEMESIIS-RCE:` form. **A strict match on `-RCE:` would have missed it.** In KQL, `has "NEMESIIS"` misses it too, because `has` matches whole terms and `NEMESIIS20plu00` is one term. **Use `contains`.**

The arithmetic canary was the **four-digit plus four-digit form**, like `set /a 2792+3539`. We did not see the eight-digit-minus-one form.

The actor ran `findstr /s /i` for `machineKey` straight from `w3wp.exe`. That means they were after the ASP.NET machine key. If you get this hit, patching is not enough. **Rotate the machine keys as well.**

## The query

It works in Defender XDR advanced hunting as is. In Microsoft Sentinel, change `Timestamp` to `TimeGenerated`.

It looks for six things under `w3wp.exe`:

| Signal | Fidelity |
| --- | --- |
| `vbc.exe` started twice in the same minute (one compile) | Low |
| `whoami` or `hostname` run from IIS | Moderate |
| `cmd.exe` output written to `C:\Windows\Temp\o_XXXXXX.txt` | High |
| The `NEMESIIS` echo marker, in any form | High |
| A `set /a` arithmetic canary | High |
| A `findstr` search for `machineKey` | High |

Normal ASP.NET apps compile with `vbc.exe` too, so a compile on its own means very little. The query only returns devices that also have **at least one Moderate or High signal**. That keeps ordinary compile noise out of the results.

```kql
// NemesIIS (CVE-2026-142748) post-exploitation hunt
// Defender XDR advanced hunting. For Sentinel, replace Timestamp with TimeGenerated.
let HuntFrom = datetime(2026-12-08);   // the patch date; go back further if you can
let IIS = DeviceProcessEvents
    | where Timestamp >= HuntFrom
    | where InitiatingProcessFileName =~ "w3wp.exe"
        or InitiatingProcessParentFileName =~ "w3wp.exe";
// 1. Paired vbc.exe compiles. IIS starts vbc.exe twice per compile.
let PairedVbc = IIS
    | where FileName =~ "vbc.exe"
    | extend Minute = bin(Timestamp, 1m)
    | join kind=inner (
        IIS
        | where FileName =~ "vbc.exe"
        | summarize Launches = count() by DeviceId, Minute = bin(Timestamp, 1m)
        | where Launches >= 2
      ) on DeviceId, Minute
    | extend DetectionReason = "Paired vbc.exe executions from IIS", Fidelity = 1;
// 2. Discovery commands run from IIS
let Discovery = IIS
    | where FileName in~ ("whoami.exe", "hostname.exe")
        or (FileName =~ "cmd.exe" and ProcessCommandLine has_any ("whoami", "hostname"))
    | extend DetectionReason = "IIS direct discovery", Fidelity = 2;
// 3. Loader writing command output to C:\Windows\Temp\o_XXXXXX.txt
let TempOutput = IIS
    | where ProcessCommandLine matches regex @"(?i)\\temp\\o_[a-z0-9]{6}\.txt"
    | extend DetectionReason = "IIS CMD temporary output", Fidelity = 3;
// 4. Echo marker. contains, not has: NEMESIIS20plu00 is a single term.
let EchoMarker = IIS
    | where ProcessCommandLine contains "NEMESIIS"
    | extend DetectionReason = "NEMESIIS echo marker", Fidelity = 3;
// 5. Arithmetic canary: 4 digits + 4 digits, or 8 digits minus 1
let MathCanary = IIS
    | where ProcessCommandLine matches regex @"(?i)set\s+/a\s+(\d{4}\s*\+\s*\d{4}|\d{8}\s*-\s*1)\b"
    | extend DetectionReason = "set /a arithmetic canary", Fidelity = 3;
// 6. Searching web roots for the ASP.NET machine key
let MachineKey = IIS
    | where (FileName =~ "findstr.exe" or ProcessCommandLine has "findstr")
        and ProcessCommandLine contains "machineKey"
    | extend DetectionReason = "machineKey search from IIS", Fidelity = 3;
let Hits = union PairedVbc, Discovery, TempOutput, EchoMarker, MathCanary, MachineKey;
// Only keep devices with at least one Moderate or High signal
let SuspectDevices = Hits
    | where Fidelity >= 2
    | distinct DeviceId;
Hits
| where DeviceId in (SuspectDevices)
| summarize DetectionReason = strcat_array(make_set(DetectionReason), "; "),
            Fidelity = max(Fidelity)
    by Timestamp, DeviceId, DeviceName, FileName, ProcessCommandLine,
       InitiatingProcessFileName, InitiatingProcessCommandLine, AccountName
| extend DetectionFidelity = case(Fidelity == 3, "High", Fidelity == 2, "Moderate", "Low")
| project Timestamp, DeviceName, FileName, ProcessCommandLine, InitiatingProcessFileName,
          InitiatingProcessCommandLine, AccountName, DetectionReason, DetectionFidelity
| sort by DeviceName asc, Timestamp asc
```

## If you get a hit

**Isolate the server before you reboot it.** Keep the IIS logs and any `C:\Windows\Temp\o_*.txt` files, because they show what the attacker ran and what came back.

Install the December 8 .NET Framework update and restart. Check the installed build against Microsoft's guidance. **A 404 on the exploit path does not prove the server is patched.**

Rotate the ASP.NET machine keys, plus any connection strings or cloud keys stored under the web root. The `findstr` search tells you the attacker went looking for exactly those.

Hunt for what may have been left behind: new `.aspx`, `.ashx` or `.config` files, new local accounts, and new scheduled tasks. Later waves dropped web shells, privilege escalation tools and coin miners. If anything beyond discovery ran, rebuild the server from a known-good backup.

Then **hunt back to at least December 8**, even on servers that look clean today.

## Credit

All of this builds on the research by Huntress: [Exploitation of NemesIIS (CVE-2026-142748) Targets IIS Servers Running ASP.NET](https://www.huntress.com/blog/nemesiis-exploitation-iis-aspnet). If you are seeing variants we have not covered, I would like to hear about them.
