# Focused commit sequence

Ordered from the original audited baseline. The ledger maps criterion IDs to implementation and reviewed SHAs.
The publication commit containing this list and any later report-only commits are visible in the PR history.

| Order | Commit                                                                                               | Change                                                                     |
| ----- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 1     | [5f3f81c066](https://github.com/Hollowvyn/Cognipace/commit/5f3f81c06605e60d96f37130b2e8dbee839fa2fb) | docs(audit): record frontend remediation design and phases                 |
| 2     | [046b412d75](https://github.com/Hollowvyn/Cognipace/commit/046b412d75abc35db30b4781001010cf4bdd9e1f) | fix(overlay): retain keyboard focus across mode changes                    |
| 3     | [de659419ec](https://github.com/Hollowvyn/Cognipace/commit/de659419ec1334f199b5ea29d6ac334a62cebd16) | fix(overlay): scroll Solve actions in short viewports                      |
| 4     | [b6f5d8f454](https://github.com/Hollowvyn/Cognipace/commit/b6f5d8f454ddfc383ef78e626ac9032c4971cb39) | fix(a11y): preserve visible focus in forced colors                         |
| 5     | [f176621973](https://github.com/Hollowvyn/Cognipace/commit/f176621973a4b6f5299b21fff41e71fe034080bf) | fix(a11y): contain and restore Library dialog focus                        |
| 6     | [229fce454e](https://github.com/Hollowvyn/Cognipace/commit/229fce454efb07f5d11f9045ae29340331c86a67) | fix(dashboard): keep short dialogs and Track forms usable                  |
| 7     | [a7b25618f7](https://github.com/Hollowvyn/Cognipace/commit/a7b25618f7b7baff560d5af9c67f25d88f3d72a1) | fix(overlay): retain tab scroll in short viewports                         |
| 8     | [83b4cc9e02](https://github.com/Hollowvyn/Cognipace/commit/83b4cc9e021a775474a77f73192504309f649996) | fix(deps): patch production advisories and align Radix slots               |
| 9     | [afb1176f8a](https://github.com/Hollowvyn/Cognipace/commit/afb1176f8a45f04986474e02919541ee3f7b2510) | fix(sync): verify private Gists and confirm first archive upload           |
| 10    | [e448a06241](https://github.com/Hollowvyn/Cognipace/commit/e448a06241e1434216a02f64b9726365d56befa1) | fix(build): retain private maps and streamline production artifacts        |
| 11    | [6b402af1f7](https://github.com/Hollowvyn/Cognipace/commit/6b402af1f70b2c70410c221c8bb3472d622d8490) | test(audit): exclude frozen review inputs from maintained suites           |
| 12    | [2856bdcc23](https://github.com/Hollowvyn/Cognipace/commit/2856bdcc233394e7a9d6943bfc2e1581bf6ec517) | fix(library): restore focus after bulk selection is cleared                |
| 13    | [1890580e71](https://github.com/Hollowvyn/Cognipace/commit/1890580e710f9c339ce83a83324a6bbc12d31fb7) | fix(privacy): expose policy and usable credential and file controls        |
| 14    | [54ea4b7517](https://github.com/Hollowvyn/Cognipace/commit/54ea4b75171a94fd81c57c6878595517e88706d3) | fix(reminders): use visible packaged notification artwork                  |
| 15    | [14d68d9c41](https://github.com/Hollowvyn/Cognipace/commit/14d68d9c41ef25542b48dd99a858e5d0749bf83c) | fix(forms): complete combobox semantics and validation focus               |
| 16    | [1bb911022f](https://github.com/Hollowvyn/Cognipace/commit/1bb911022fc5815f7bec734f708adb0918f6c4ad) | fix(library): announce and defer search with named tables and pagers       |
| 17    | [6d680df7ea](https://github.com/Hollowvyn/Cognipace/commit/6d680df7eaed4e768afc1f3d9154a95b187066ff) | fix(tracks): expose collection lists and valid disclosure targets          |
| 18    | [bcba729350](https://github.com/Hollowvyn/Cognipace/commit/bcba72935026b2f4ee5c95fe075760b97a4fd5f7) | fix(security): initialize jitless validation and constrain page actions    |
| 19    | [a29e80948f](https://github.com/Hollowvyn/Cognipace/commit/a29e80948f7b68c0a9995034bc88618af57d79dc) | fix(pages): provide startup recovery copy and dashboard favicon            |
| 20    | [8105ab3e71](https://github.com/Hollowvyn/Cognipace/commit/8105ab3e71ba52b0f186af1ee4fe3a5916e7f4d3) | fix(tracks): page preview rows and defer closed groups                     |
| 21    | [6fe111b372](https://github.com/Hollowvyn/Cognipace/commit/6fe111b3727f8a4addf20c302c791e4ce9c78dae) | fix(tracks): recover selections when draft storage fails                   |
| 22    | [914f666ad3](https://github.com/Hollowvyn/Cognipace/commit/914f666ad3cac2d144bb3e0436748dd1563606a9) | fix(tracks): complete group tabs and respect reduced motion                |
| 23    | [0147870e95](https://github.com/Hollowvyn/Cognipace/commit/0147870e9510b1fdb494fdb3834791469cb44be4) | fix(tracks): batch menu layout and cache settled measurements              |
| 24    | [b61a0ac719](https://github.com/Hollowvyn/Cognipace/commit/b61a0ac719c8dea22409a27597d65cdfc90c4769) | fix(popup): recover failed reads and retain accessible action feedback     |
| 25    | [3a970b3585](https://github.com/Hollowvyn/Cognipace/commit/3a970b3585d13371105d8d3333187ca36c8475a9) | fix(popup): reflow cards and controls with enlarged text                   |
| 26    | [bfdcabf213](https://github.com/Hollowvyn/Cognipace/commit/bfdcabf213ec0f55786180055585545b0fc77144) | test(tracks): narrow the active track fixture before rendering             |
| 27    | [81c53600ed](https://github.com/Hollowvyn/Cognipace/commit/81c53600edb1c3a309ac52d92ee309e736f9b506) | build(notes): declare the existing Markdown parser dependencies            |
| 28    | [8d77dc5000](https://github.com/Hollowvyn/Cognipace/commit/8d77dc500018f13c4aeaaa9f3a81402082d6e1ed) | perf(dashboard): load management routes on navigation                      |
| 29    | [d6a8c59437](https://github.com/Hollowvyn/Cognipace/commit/d6a8c59437dbff3faf6ec80ab0abefd42c42b0ca) | fix(analytics): grow summary metrics and align their rows                  |
| 30    | [1a3ff391c5](https://github.com/Hollowvyn/Cognipace/commit/1a3ff391c534bfbe1d3a4d4c28ed18cd8262c2e1) | fix(validation): preserve existing UTC timestamp precision                 |
| 31    | [79c65f69f4](https://github.com/Hollowvyn/Cognipace/commit/79c65f69f44961dae8720c995afad274893fad39) | fix(overlay): reflow the command bar and make dock movement accessible     |
| 32    | [6f7532b36f](https://github.com/Hollowvyn/Cognipace/commit/6f7532b36fa686e94f1fe8de81c31c6810ac267b) | fix(overlay): reveal focused host controls and declare the UI language     |
| 33    | [90c5b7af41](https://github.com/Hollowvyn/Cognipace/commit/90c5b7af412d151e28cd7ba89e2068f7eb54e377) | fix(a11y): name study actions and clarify overlay document structure       |
| 34    | [f9bd6dff02](https://github.com/Hollowvyn/Cognipace/commit/f9bd6dff02967f0520a6b686bcb69f4fffc38631) | fix(capture): bound cached captures and release saved attempts             |
| 35    | [cf7adba160](https://github.com/Hollowvyn/Cognipace/commit/cf7adba160038ad532d3818cfb126e073c1d2ce7) | fix(validation): retain the Drive timestamp length bound                   |
| 36    | [68fb73e2dd](https://github.com/Hollowvyn/Cognipace/commit/68fb73e2dd2f758ffe63f043bfcd02ca839c5e45) | fix(privacy): add resumable installation data erasure                      |
| 37    | [9f12521a6b](https://github.com/Hollowvyn/Cognipace/commit/9f12521a6b293a4516e7c8b0621cab18bcb267a0) | fix(notes): parse previews in background and render bounded safe batches   |
| 38    | [460a7a16cc](https://github.com/Hollowvyn/Cognipace/commit/460a7a16cc10635759911ee59a725388d60efc62) | fix(dashboard): announce and focus the active page after navigation        |
| 39    | [081d99a621](https://github.com/Hollowvyn/Cognipace/commit/081d99a62197df22462327513dbac373d161bbe8) | perf(analytics): load chart cards as they approach the viewport            |
| 40    | [34ba61ceaa](https://github.com/Hollowvyn/Cognipace/commit/34ba61ceaa2b7e772c05d606c681c03fa519ca01) | fix(analytics): preserve browser gestures and provide named map controls   |
| 41    | [a2e6ae4111](https://github.com/Hollowvyn/Cognipace/commit/a2e6ae4111b7d9859a0252640c9aae5ebf83e9b9) | fix(charts): scope dynamic themes and repair vendor markup                 |
| 42    | [2fb6a7c8f8](https://github.com/Hollowvyn/Cognipace/commit/2fb6a7c8f8362c4564fe804126ee38569fb60683) | fix(overlay): clamp enlarged docks and composite selected rating colors    |
| 43    | [bb61ecb723](https://github.com/Hollowvyn/Cognipace/commit/bb61ecb723c928692ad0f9486f4057d10b159b03) | fix(settings): dismiss error hints without losing field context            |
| 44    | [3bcac173a4](https://github.com/Hollowvyn/Cognipace/commit/3bcac173a4e0e90000f986f43e8056f8447afd30) | fix(forms): give editable fields a contrasting theme boundary              |
| 45    | [ea56ffb289](https://github.com/Hollowvyn/Cognipace/commit/ea56ffb2895343b3216e05b6104b39640f47ab4d) | fix(dashboard): enlarge compact actions and wrap queue titles              |
| 46    | [0dd11dae07](https://github.com/Hollowvyn/Cognipace/commit/0dd11dae07890ab7f3464b710efd9214355b01cd) | fix(print): retain reading content and hide extension navigation           |
| 47    | [b9fa102ce1](https://github.com/Hollowvyn/Cognipace/commit/b9fa102ce11f934885ee685d2feef4e2c1e62e90) | chore(dashboard): enforce erased type imports                              |
| 48    | [fd7bb43a37](https://github.com/Hollowvyn/Cognipace/commit/fd7bb43a3729f9a626091f453b3ee92483c13b14) | fix(dashboard): erase the placeholder route path import                    |
| 49    | [d1e34c3525](https://github.com/Hollowvyn/Cognipace/commit/d1e34c3525370a78606ad990975f7569690e1a64) | fix(notes): use the DOM-free decoder in the extension worker               |
| 50    | [cb81073265](https://github.com/Hollowvyn/Cognipace/commit/cb81073265221ea372098367706743102e01956d) | fix(popup): retain mode action focus while its mutation is pending         |
| 51    | [80cfb36e9f](https://github.com/Hollowvyn/Cognipace/commit/80cfb36e9f369bdde3dee5e07e1dcdd6f60c2c4a) | fix(settings): nest data management under the page heading                 |
| 52    | [3a5fae5c01](https://github.com/Hollowvyn/Cognipace/commit/3a5fae5c014c8326d93849e4ce5e29755ac7e799) | fix(dashboard): keep the placeholder helper self-contained                 |
| 53    | [cc66860ccc](https://github.com/Hollowvyn/Cognipace/commit/cc66860cccfd4608da3deb25db7308527d176324) | fix(dashboard): transfer owned focus when a pending heading is replaced    |
| 54    | [b9dff6ac1f](https://github.com/Hollowvyn/Cognipace/commit/b9dff6ac1ffa8e0c62a97b3144f31ff48e8f7e45) | fix(library): extend checkbox hit areas beyond their glyphs                |
| 55    | [3cdf9e2157](https://github.com/Hollowvyn/Cognipace/commit/3cdf9e21577e7281691c54eb0aaa64ce47ee1bd8) | fix(popup): constrain the active track action at high zoom                 |
| 56    | [56bf81bd0f](https://github.com/Hollowvyn/Cognipace/commit/56bf81bd0fee566b849e212e91a2ed66a21755a4) | perf(runtime): isolate compact clients from worker and management modules  |
| 57    | [2d49f76b65](https://github.com/Hollowvyn/Cognipace/commit/2d49f76b65a9f374dafc7fac13ead3527edd05f6) | fix(print): hide button-style links with digital actions                   |
| 58    | [7076c5c754](https://github.com/Hollowvyn/Cognipace/commit/7076c5c75415f653d7ffc490d0a27302c11d58da) | perf(ui): scope entry styles and defer expanded overlay assets             |
| 59    | [015b34afe9](https://github.com/Hollowvyn/Cognipace/commit/015b34afe9a92494e80363b16b77fd23a48771a2) | fix(print): wrap long source lines within the paper width                  |
| 60    | [6bc3ba1c70](https://github.com/Hollowvyn/Cognipace/commit/6bc3ba1c709c33b3f2f5134828156c1c022811ce) | build(test): pin verification tools and patch transitive advisories        |
| 61    | [b535c7904b](https://github.com/Hollowvyn/Cognipace/commit/b535c7904b92f397ca3b386bde5377cd4b440cb0) | fix(dashboard): identify edited records in browser titles                  |
| 62    | [7c7fbc0ebf](https://github.com/Hollowvyn/Cognipace/commit/7c7fbc0ebf20758d3c4c35c92134c0f79864eb87) | fix(privacy): project only displayed study data across runtime surfaces    |
| 63    | [fdedcdf1f6](https://github.com/Hollowvyn/Cognipace/commit/fdedcdf1f6afa4d457d51a9cce77a5e7e4d181f0) | fix(privacy): read dashboard appearance without loading full preferences   |
| 64    | [3b7b464d8d](https://github.com/Hollowvyn/Cognipace/commit/3b7b464d8d8e99d916a33121958ebb95cb03a7d1) | perf(runtime): keep identity readers out of backup and scheduling schemas  |
| 65    | [72831b48f2](https://github.com/Hollowvyn/Cognipace/commit/72831b48f27303bcbfe2a1eec82bad51c8e9e7c7) | feat(i18n): centralize English messages and locale value formatters        |
| 66    | [6fdbdcd324](https://github.com/Hollowvyn/Cognipace/commit/6fdbdcd3248708f8d99444b52a9e2942571a6843) | fix(security): contain runtime failures before extension transport         |
| 67    | [b9a6aa8145](https://github.com/Hollowvyn/Cognipace/commit/b9a6aa8145474622bf310a5206d9ae669e97dd28) | test(security): assert controlled Analytics failure guidance               |
| 68    | [d636f45053](https://github.com/Hollowvyn/Cognipace/commit/d636f45053e9c6845d583e8afb61419366dc9e64) | build(css): enforce semantic stylesheet linting with failure controls      |
| 69    | [8ac0638847](https://github.com/Hollowvyn/Cognipace/commit/8ac0638847a38f285b55c7e3752d631d0e5196a9) | test(overlay): exercise the production context query and invalidation      |
| 70    | [e2ecdc2efe](https://github.com/Hollowvyn/Cognipace/commit/e2ecdc2efe4dfd0ac421c19cf2f449c6f1c1f5d3) | style(tokens): canonicalize white literals for the stylesheet gate         |
| 71    | [adb61996e7](https://github.com/Hollowvyn/Cognipace/commit/adb61996e748bd7d4c652603b09cefdae46fc15e) | fix(notes): nest preview headings within the owning surface outline        |
| 72    | [efb8f48109](https://github.com/Hollowvyn/Cognipace/commit/efb8f48109cd02a6c33b0804643d0f164076157a) | feat(i18n): format displayed values and isolate multilingual user text     |
| 73    | [204da11b5f](https://github.com/Hollowvyn/Cognipace/commit/204da11b5f8ef77a4f865b8f72f66787f4fd99a1) | style(theme): express semantic palette colors in OKLCH                     |
| 74    | [26e2c8fbd6](https://github.com/Hollowvyn/Cognipace/commit/26e2c8fbd63b30f1030a671db7e81e8b9f7fb11e) | fix(typography): scale reading copy and allow Analytics rows to grow       |
| 75    | [aac92d91f6](https://github.com/Hollowvyn/Cognipace/commit/aac92d91f67b8604ac94e79dfcbec56e9472181f) | style(layout): reuse the spacing scale across Analytics and overlays       |
| 76    | [d629563d97](https://github.com/Hollowvyn/Cognipace/commit/d629563d97ced64c98a774b9cd38532d5e727638) | test(popup): require controlled guidance for private runtime failures      |
| 77    | [6ab6b29c66](https://github.com/Hollowvyn/Cognipace/commit/6ab6b29c66982d557bb9573841c110382e8cfc69) | test(runtime): keep regression fixtures typed and lintable                 |
| 78    | [e45438ae07](https://github.com/Hollowvyn/Cognipace/commit/e45438ae07472061bbec480a96dfc5d1ee6362d1) | test(mutation): require six surface behavior mutations to fail             |
| 79    | [376ee08ba3](https://github.com/Hollowvyn/Cognipace/commit/376ee08ba3014a205f0669a764a1ce6f7d76a32c) | fix(import): regenerate the published schema with the patched validator    |
| 80    | [b0061c186d](https://github.com/Hollowvyn/Cognipace/commit/b0061c186d269791ea573928bba319d491c7c0e6) | fix(popup): preserve the intrinsic width during native action sizing       |
| 81    | [ef5ea069ab](https://github.com/Hollowvyn/Cognipace/commit/ef5ea069ab3f47575ad6e1610729944b41b0322c) | fix(i18n): preserve field identity and catalog complete component messages |
| 82    | [87b3024756](https://github.com/Hollowvyn/Cognipace/commit/87b3024756249875eb86ccd8dc9e9c9e1654aeeb) | fix(runtime): preserve typed recovery and not-found guidance               |
| 83    | [a19ffc233f](https://github.com/Hollowvyn/Cognipace/commit/a19ffc233f4ef681b6e71e4c5bc671a2b07f9288) | test(coverage): block per-file regressions against the recorded baseline   |
| 84    | [60f8e2349a](https://github.com/Hollowvyn/Cognipace/commit/60f8e2349aed0e176e0626c3daf568f78e8072d5) | fix(i18n): keep composed labels and quantities in complete messages        |
| 85    | [14979f97b5](https://github.com/Hollowvyn/Cognipace/commit/14979f97b53b3fef52c0657d0c40d4fe8f1f3cff) | fix(privacy): dispose stale overlays when erasure notification is missed   |
| 86    | [479866eafd](https://github.com/Hollowvyn/Cognipace/commit/479866eafdf4d2bd978194bbae25182744b6a4e4) | fix(i18n): catalog map direction labels before message substitution        |
| 87    | [fc5a1bf688](https://github.com/Hollowvyn/Cognipace/commit/fc5a1bf688f122f4972a344356e5ba35f03357cb) | perf(overlay): emit interaction-loaded modules behind a scoped bootstrap   |
| 88    | [212560d649](https://github.com/Hollowvyn/Cognipace/commit/212560d649ba79fba9b68fbe01777a92e6bcce2f) | fix(i18n): complete reordered messages and metric values                   |
| 89    | [2345cc856c](https://github.com/Hollowvyn/Cognipace/commit/2345cc856cab12864d5d3f02e5efba19edf92562) | fix(ui): reflow summary and overlay content at large text                  |
| 90    | [5fd1cb7c6d](https://github.com/Hollowvyn/Cognipace/commit/5fd1cb7c6d450615321a83097eb0604ba2cae9f3) | perf(frontend): keep compact startup consumers on light public imports     |
| 91    | [4e5e041c17](https://github.com/Hollowvyn/Cognipace/commit/4e5e041c17a3d6b59edc6db27fce9544354da4a7) | fix(analytics): preserve semantic validity after every chart loads         |
| 92    | [3f86603c97](https://github.com/Hollowvyn/Cognipace/commit/3f86603c978fa64627a4bd4163e69dd9dab30ee5) | perf(dashboard): preserve drafts through a light Notes provider entry      |
| 93    | [d73855737e](https://github.com/Hollowvyn/Cognipace/commit/d73855737ed98b2c52a63fc1384875f47ac5a9f4) | fix(analytics): reserve readable plot space without height feedback        |
| 94    | [78e5cd55e3](https://github.com/Hollowvyn/Cognipace/commit/78e5cd55e3658cd219c501b8f638ac646b2a7eda) | fix(overlay): contain enlarged header rows after deferred styles load      |
| 95    | [7ca8f9cd25](https://github.com/Hollowvyn/Cognipace/commit/7ca8f9cd25e112be91d3af37f403f213fb91f084) | perf(runtime): erase the shell contract side-effect import                 |
| 96    | [d982dc39f1](https://github.com/Hollowvyn/Cognipace/commit/d982dc39f1560d672a254df0e3c57cf6d7360e3f) | fix(i18n): format remaining consumed numeric values                        |
| 97    | [669ebdae71](https://github.com/Hollowvyn/Cognipace/commit/669ebdae7156ce331c9a8855a03e31d82f130620) | test(frontend): enforce packaged surface regression gates                  |
| 98    | [f9a411bee6](https://github.com/Hollowvyn/Cognipace/commit/f9a411bee638f2eeecff483a3df9cc4d3c0889bd) | docs(frontend): document runtime boundaries and human review gates         |
| 99    | [628b33986d](https://github.com/Hollowvyn/Cognipace/commit/628b33986dbf2ae763fa06abb9c60409f7193a3e) | perf(dashboard): keep sync header out of transfer schema initialization    |
| 100   | [b8ca34211c](https://github.com/Hollowvyn/Cognipace/commit/b8ca34211cc9ca4d12cb05f0a59a3b1101808d1b) | fix(settings): nest import headings under data management                  |
| 101   | [f2e11482cf](https://github.com/Hollowvyn/Cognipace/commit/f2e11482cf0e3629c3d909c8da48b4a8f5fadf75) | build(lint): exclude generated evidence and private map archives           |
| 102   | [546eab48a4](https://github.com/Hollowvyn/Cognipace/commit/546eab48a4ea0cbbe7c70ccb40782f7f3e3d52e7) | test(packaged): collect visible outlines and current import labels         |
| 103   | [700e730598](https://github.com/Hollowvyn/Cognipace/commit/700e730598040cc934d8c6dfd6d8c4e2e600e38e) | test(performance): tighten initial surface byte budgets                    |
| 104   | [8d1a18e6ab](https://github.com/Hollowvyn/Cognipace/commit/8d1a18e6abaf85c0a79e345d8a3fc4f94f7b6f43) | fix(overlay): reflow fresh Solve content at enlarged text                  |
| 105   | [39ae231667](https://github.com/Hollowvyn/Cognipace/commit/39ae231667f3dd8d8382f0f19951f7c8aa571d11) | fix(analytics): fit enlarged map labels and every control row              |
| 106   | [e70f728dea](https://github.com/Hollowvyn/Cognipace/commit/e70f728dead16751baa9255f1a0f05ad7abe05ec) | fix(a11y): include visible actions in their accessible names               |
| 107   | [0c6d94d156](https://github.com/Hollowvyn/Cognipace/commit/0c6d94d156ff34af4b1c3efbd4896f54267d0b58) | test(packaged): observe the first native toolbar resource graph            |
| 108   | [bf2a7c2a0a](https://github.com/Hollowvyn/Cognipace/commit/bf2a7c2a0a55cb482b25fa82932a42632bb80377) | fix(overlay): retain complete submission status in narrow panels           |
| 109   | [d89101eccb](https://github.com/Hollowvyn/Cognipace/commit/d89101eccb0509a46aa60b9e352d49d7eecfd0b3) | fix(a11y): name the loading Performance action consistently                |
| 110   | [68176b9214](https://github.com/Hollowvyn/Cognipace/commit/68176b9214835bfa66351093d376825cdbb5c65e) | test(packaged): preserve control HTML reports outside test output          |
| 111   | [a0d883e302](https://github.com/Hollowvyn/Cognipace/commit/a0d883e3023ff6399544db5432cbda93ca4ecbfb) | fix(ui): reflow dashboard controls for enlarged text                       |
| 112   | [c4aece13a9](https://github.com/Hollowvyn/Cognipace/commit/c4aece13a9a0bc3757dd26a9db20d8ff3c3703bf) | docs(testing): specify enlarged-text Settings help smoke                   |
| 113   | [e5baed4312](https://github.com/Hollowvyn/Cognipace/commit/e5baed431271f1f5e3861d844102d3a6e78cdcd6) | test(visual): activate the chart before narrow snapshots                   |
| 114   | [828c9ca4c5](https://github.com/Hollowvyn/Cognipace/commit/828c9ca4c5f18e0d5033dc9e067e65255f46d887) | fix(analytics): measure axis labels with their rendered font               |
| 115   | [ef24327047](https://github.com/Hollowvyn/Cognipace/commit/ef24327047f98aad6605f320606df357de39f967) | test(analytics): distinguish preview status and Breakdown actions          |
| 116   | [f1865bf41d](https://github.com/Hollowvyn/Cognipace/commit/f1865bf41d37813f8c98bc47ecd9c3a9f44d1662) | fix(ui): preserve narrow Library and Track summary content                 |
| 117   | [42459f3a76](https://github.com/Hollowvyn/Cognipace/commit/42459f3a767534e25cad415bd0296b2ce1967800) | test(visual): synchronize owned clocks and await settled toolbar modes     |
| 118   | [ab5cb10abe](https://github.com/Hollowvyn/Cognipace/commit/ab5cb10abeb2f51d78f68ad0dadcda9f5f44a3ab) | fix(a11y): restore map focus after inspection views                        |
| 119   | [ecdb9cab52](https://github.com/Hollowvyn/Cognipace/commit/ecdb9cab526b494865c8e4792fdc27a5143c0d25) | fix(ui): wrap narrow table controls and Track summary labels               |
| 120   | [bb3f6b0d17](https://github.com/Hollowvyn/Cognipace/commit/bb3f6b0d175541386a67adc79980961ac040e6a5) | test(coverage): exercise recovery disposal and metric edge paths           |
| 121   | [a74b01250e](https://github.com/Hollowvyn/Cognipace/commit/a74b01250e1475a0a8cdc41f56a7978f6567cb8c) | test(visual): capture the actual native active-track card                  |
| 122   | [82e865c314](https://github.com/Hollowvyn/Cognipace/commit/82e865c31489e4297a5bf6cb0c84cccc4a53df41) | test(i18n): avoid redundant numeric type instantiation                     |
| 123   | [101ad18586](https://github.com/Hollowvyn/Cognipace/commit/101ad185860f05b7117722390dd890f935e874d7) | test(a11y): scan settled native Extra Practice controls                    |
| 124   | [3a2e2a4690](https://github.com/Hollowvyn/Cognipace/commit/3a2e2a4690c3dc2efa81c186147550a75c3925cc) | fix(tracks): keep responsive styles with the owning component              |
| 125   | [f6970adcc5](https://github.com/Hollowvyn/Cognipace/commit/f6970adcc56010fbc7c134f839c01837c34f30eb) | docs(testing): clarify synthetic local archive persistence                 |
| 126   | [1deb20a3fa](https://github.com/Hollowvyn/Cognipace/commit/1deb20a3fa066061c07552d191e0d76d3b0274d9) | test(visual): version independently reviewed extension baselines           |
| 127   | [643ca5e3eb](https://github.com/Hollowvyn/Cognipace/commit/643ca5e3eb4924358e157b484626a4fc3f480e2d) | docs(design): reflect scalable Analytics reading geometry                  |
| 128   | [f8b0733bac](https://github.com/Hollowvyn/Cognipace/commit/f8b0733bac87053f1b572ecc438adcac6b5a94cd) | style(tests): format safe-error expectations                               |
| 129   | [f0c8e60e4d](https://github.com/Hollowvyn/Cognipace/commit/f0c8e60e4ddc41ea249ff598a3f75bf456b92d73) | docs(audit): publish remediation ledger and independent evidence           |
| 130   | [14adceb64a](https://github.com/Hollowvyn/Cognipace/commit/14adceb64a99e95958ff313443532aa620b372e9) | test(a11y): wait for rendered tab zoom geometry                            |
| 131   | [0b289db190](https://github.com/Hollowvyn/Cognipace/commit/0b289db190f6337183cc03839fd0b41bc3bf806b) | test(performance): calibrate hosted surface budgets                        |
| 132   | [1c0685c894](https://github.com/Hollowvyn/Cognipace/commit/1c0685c89419014d2fa827a189d234580e32f7cf) | test(runtime): compare retry snapshot bytes natively                       |
| 133   | [2eba9ab123](https://github.com/Hollowvyn/Cognipace/commit/2eba9ab123410e15405bb919293004b9b6306a2c) | test(browser): await the real Chrome debugger endpoint                     |
| 134   | [04361d9f9c](https://github.com/Hollowvyn/Cognipace/commit/04361d9f9cd968e4554075c47527b62a73baf9a4) | test(i18n): attribute numeric inventory failures by source                 |
| 135   | [3df84d4848](https://github.com/Hollowvyn/Cognipace/commit/3df84d484879735a00eb8e05ef00454c917381ef) | test(visual): capture settled native popup actions                         |
