# Tenniscenter Bad Saarow – ClubDisplay demo (v0.1.2)

Standalone entrance display at https://clubdisplay.tennilo.de/bad-saarow/. Six indoor courts; Laykold 1–3, carpet 4–6; right-side circulation, staircase, reception, changing rooms and restaurant derived from the supplied hand sketch. Schematic, not a surveyed floor plan.

Demo date 05.12.2026; passive automatic 12-second rotation starts immediately. Fixed sample time 10:00, alternate scenario via ?zeit=15:00 in the URL (no on-screen controls). Distinct team and booking welcomes, six-court occupancy, paginated venue schedule, schematic routes only to assigned courts, and pending court assignments. All bookings and match pairings are fictional; no live writes or scraping. No touchscreen, buttons, clickable map or booking links. No changes to the NTC or main TENNILO demo.

Live integration: eBuSy https://tenniscenter-badsaarow.ebusy.de/ (authorized read-only feed with individual booking visibility agreed with center); nuLiga https://tvbb.liga.nu/ (all clubs, filter by Bad Saarow Hardcourt/Teppich); weekly TVBB venue plan https://tvbb.de/hallenplan-winterrunde-fuers-wochenende/; exact courts must be confirmed by an explicit assignment, not inferred from surface. Pending follow-on matches remain unassigned until confirmed. Deploy separately through deploy-saarow.yml.

Winter demo allocation: simultaneous league fixtures on courts 1/2 (Laykold) and 5/6 (carpet). Independent bookings on courts 3 and 4. The example uses these typical court pairs, not a binding rule for live scheduling.

Live matching plan: combine nuLiga venue/date/time/team pairing with authorized eBuSy court reservations. Ambiguous or missing matches remain unassigned; surface alone is not a confirmed court number. No live integration is implemented yet.
