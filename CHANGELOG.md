# Changelog

## [2.4.0](https://github.com/Hollowvyn/Cognipace/compare/v2.3.1...v2.4.0) (2026-12-04)


### Features

* **notes:** add durable learning archives and full v7 backups ([#218](https://github.com/Hollowvyn/Cognipace/issues/218)) ([d93f7fc](https://github.com/Hollowvyn/Cognipace/commit/d93f7fcc2872841452bc0adbe3548ed998ee282c))
* **notes:** add persistent notes and submission history ([#221](https://github.com/Hollowvyn/Cognipace/issues/221)) ([2062708](https://github.com/Hollowvyn/Cognipace/commit/20627082582014f7bc12f80b036d03ff30681ad8))


### Bug Fixes

* **ai:** recover unusable assessment output ([#220](https://github.com/Hollowvyn/Cognipace/issues/220)) ([fdebfdc](https://github.com/Hollowvyn/Cognipace/commit/fdebfdcfb7f71b0334b671187769bbd35dd11283))
* **popup:** show Continue track and share UX review tools ([#223](https://github.com/Hollowvyn/Cognipace/issues/223)) ([cd12f10](https://github.com/Hollowvyn/Cognipace/commit/cd12f10feb692980a503f7b8d5aa3fc5a0a2e2a3))

## [2.3.1](https://github.com/Hollowvyn/Cognipace/compare/v2.3.0...v2.3.1) (2026-10-31)


### Bug Fixes

* **ai:** improve assessment recovery across providers ([#213](https://github.com/Hollowvyn/Cognipace/issues/213)) ([b7ae537](https://github.com/Hollowvyn/Cognipace/commit/b7ae5374f07d74b83a021363c5a827164c05d286))

## [2.3.0](https://github.com/Hollowvyn/Cognipace/compare/v2.2.0...v2.3.0) (2026-10-30)


### Features

* **analytics:** redesign analytics cards and period metrics ([#206](https://github.com/Hollowvyn/Cognipace/issues/206)) ([a794446](https://github.com/Hollowvyn/Cognipace/commit/a7944466d1f7991e711ba8b23ca76daa551f3780))
* **fsrs:** activate phase e daily scheduling ([#207](https://github.com/Hollowvyn/Cognipace/issues/207)) ([21b190f](https://github.com/Hollowvyn/Cognipace/commit/21b190ff5286b23ae21c8f8b02ac8ee7437196bb))
* **fsrs:** preserve evidence and recover backup replacements ([#198](https://github.com/Hollowvyn/Cognipace/issues/198)) ([9230a70](https://github.com/Hollowvyn/Cognipace/commit/9230a7094e4811a38f87d1573c7ea1dee648129f))
* **overlay:** add focused tabs and progressive AI hints ([#202](https://github.com/Hollowvyn/Cognipace/issues/202)) ([9cafaf7](https://github.com/Hollowvyn/Cognipace/commit/9cafaf7bb1fcea02b16fb78bd1329100c618ae36))
* **practice:** make review saves durable and corrections safe ([#205](https://github.com/Hollowvyn/Cognipace/issues/205)) ([c6563ce](https://github.com/Hollowvyn/Cognipace/commit/c6563ced17b2679f75c306f6ad1f1b0eee1cb4d3))
* **practice:** preview native FSRS review intervals ([#208](https://github.com/Hollowvyn/Cognipace/issues/208)) ([c4ce5d9](https://github.com/Hollowvyn/Cognipace/commit/c4ce5d9568131e09b3ee3c9586fe76f7283cb32e))


### Performance Improvements

* **fsrs:** measure and improve local scaling ([#209](https://github.com/Hollowvyn/Cognipace/issues/209)) ([ef14c1a](https://github.com/Hollowvyn/Cognipace/commit/ef14c1a5b49058206c829542447a58972bc08aa6))
* **overlay:** measure startup baseline ([#211](https://github.com/Hollowvyn/Cognipace/issues/211)) ([d45f457](https://github.com/Hollowvyn/Cognipace/commit/d45f457578ad3a2caea44161b5ba4b3268790f0d))

## [2.2.0](https://github.com/Hollowvyn/Cognipace/compare/v2.1.0...v2.2.0) (2026-10-05)


### Features

* **analytics:** add difficulty outcomes and recorded time ([#195](https://github.com/Hollowvyn/Cognipace/issues/195)) ([fb20a42](https://github.com/Hollowvyn/Cognipace/commit/fb20a423017e11a38c4ad3ea0f1a019edb4fcd52))
* **analytics:** refine topic and workload views ([#187](https://github.com/Hollowvyn/Cognipace/issues/187)) ([dc0fc6f](https://github.com/Hollowvyn/Cognipace/commit/dc0fc6f2a8297c9bcdd7189336b99e0867740770))
* **analytics:** show full retention landscape with box zoom ([#192](https://github.com/Hollowvyn/Cognipace/issues/192)) ([9ea4493](https://github.com/Hollowvyn/Cognipace/commit/9ea4493cb57031047272b3bb808028ed11df16b7))
* **assessment:** add structured LeetCode submission analysis ([#194](https://github.com/Hollowvyn/Cognipace/issues/194)) ([bbb3b5d](https://github.com/Hollowvyn/Cognipace/commit/bbb3b5d820d81979e418b1b238a6d1491b039985))
* **genai:** add optional OpenRouter connection ([#199](https://github.com/Hollowvyn/Cognipace/issues/199)) ([eb965f0](https://github.com/Hollowvyn/Cognipace/commit/eb965f0a8a9238ff194ca41d1d9c7f9d6de7a450))
* **overview:** show daily recorded practice time ([#191](https://github.com/Hollowvyn/Cognipace/issues/191)) ([c618b77](https://github.com/Hollowvyn/Cognipace/commit/c618b770bbf73d53349db3b62aa457ee07833967))


### Bug Fixes

* **analytics:** restore combined new problem outcomes ([#197](https://github.com/Hollowvyn/Cognipace/issues/197)) ([d829a70](https://github.com/Hollowvyn/Cognipace/commit/d829a70592bfc17c0f52c14bdfd9784980dc5adb))
* **build:** restrict dev dependency scans to source entrypoints ([#200](https://github.com/Hollowvyn/Cognipace/issues/200)) ([b304c36](https://github.com/Hollowvyn/Cognipace/commit/b304c36e89f1414c1f621a37412864ecfb14415b))
* **db:** preserve shipped FSRS snapshots for future upgrades ([#190](https://github.com/Hollowvyn/Cognipace/issues/190)) ([92ba67d](https://github.com/Hollowvyn/Cognipace/commit/92ba67d5e8945e10e478e3f59578544408b7cd9e))
* **fsrs:** capture reproducible scheduling evidence ([#196](https://github.com/Hollowvyn/Cognipace/issues/196)) ([36d5ef7](https://github.com/Hollowvyn/Cognipace/commit/36d5ef708cd2c68602da4e884aca610d062b6569))
* **genai:** persist and test AI provider connections ([#188](https://github.com/Hollowvyn/Cognipace/issues/188)) ([b2d9291](https://github.com/Hollowvyn/Cognipace/commit/b2d9291f62bf358ef9a4204e6cf18c1f50dc3a0a))
* **practice:** preserve streak until a local day fails ([#193](https://github.com/Hollowvyn/Cognipace/issues/193)) ([cb56d9a](https://github.com/Hollowvyn/Cognipace/commit/cb56d9a62d62727108550bbbac7a5786ec016438))

## [2.1.0](https://github.com/Hollowvyn/Cognipace/compare/v2.0.1...v2.1.0) (2026-10-03)


### Features

* **analytics:** refine charts and separate first outcomes ([#184](https://github.com/Hollowvyn/Cognipace/issues/184)) ([7cccd2d](https://github.com/Hollowvyn/Cognipace/commit/7cccd2d7b63d8d01e226227ca9e62247e3c165e1))


### Bug Fixes

* **tracks:** derive current chapter from next question ([#185](https://github.com/Hollowvyn/Cognipace/issues/185)) ([d0b3337](https://github.com/Hollowvyn/Cognipace/commit/d0b3337f3d2c3219196d36ec982a13db4d230563))

## [2.0.1](https://github.com/Hollowvyn/Cognipace/compare/v2.0.0...v2.0.1) (2026-10-02)


### Bug Fixes

* **leetcode:** poll results after keyboard submissions ([#179](https://github.com/Hollowvyn/Cognipace/issues/179)) ([2158ada](https://github.com/Hollowvyn/Cognipace/commit/2158adaa7f10975f2fbae90dcf1d9af4e3a162d0))

## [2.0.0](https://github.com/Hollowvyn/Cognipace/compare/v1.4.0...v2.0.0) (2026-10-02)


### ⚠ BREAKING CHANGES

* **overlay:** remove structured-log editing ([#175](https://github.com/Hollowvyn/Cognipace/issues/175))

### Features

* **imports:** add non-destructive content imports ([#172](https://github.com/Hollowvyn/Cognipace/issues/172)) ([df6d189](https://github.com/Hollowvyn/Cognipace/commit/df6d1897430c4e14b43a17ed16b1fefc2f4cc260))
* **overlay:** remove structured-log editing ([#175](https://github.com/Hollowvyn/Cognipace/issues/175)) ([fbdda25](https://github.com/Hollowvyn/Cognipace/commit/fbdda2583e02952fde6fcf2c0876d9a0a95c4434))
* **tracks:** add remove-from-track action ([#174](https://github.com/Hollowvyn/Cognipace/issues/174)) ([709957e](https://github.com/Hollowvyn/Cognipace/commit/709957e616d4e7c99a119734fd240db643d33613))


### Bug Fixes

* **tracks:** paginate problem tables at 15 rows ([#176](https://github.com/Hollowvyn/Cognipace/issues/176)) ([94e88d3](https://github.com/Hollowvyn/Cognipace/commit/94e88d325c6a46068e1625379db46b217905616d))

## [1.4.0](https://github.com/Hollowvyn/Cognipace/compare/v1.3.2...v1.4.0) (2026-09-26)


### Features

* **release:** prepare private Chrome Web Store publication ([#165](https://github.com/Hollowvyn/Cognipace/issues/165)) ([472a053](https://github.com/Hollowvyn/Cognipace/commit/472a053d60966798f4727b1540c9adc7eb89e7ab))
* **topics:** add canonical taxonomy and Library filtering ([#171](https://github.com/Hollowvyn/Cognipace/issues/171)) ([1f61c89](https://github.com/Hollowvyn/Cognipace/commit/1f61c89b3f2440351c55e21dea42d926b1c968ef))

## [1.3.2](https://github.com/Hollowvyn/cognipace-v2/compare/v1.3.1...v1.3.2) (2026-09-14)


### Bug Fixes

* **build:** use visible WXT output paths ([#160](https://github.com/Hollowvyn/cognipace-v2/issues/160)) ([f7e0d2c](https://github.com/Hollowvyn/cognipace-v2/commit/f7e0d2c75d76d41f0a3cf7975d54e90250d05b6f))

## [1.3.1](https://github.com/Hollowvyn/cognipace-v2/compare/v1.3.0...v1.3.1) (2026-09-13)


### Bug Fixes

* **practice:** make FSRS due dates authoritative ([#156](https://github.com/Hollowvyn/cognipace-v2/issues/156)) ([7b0f4d4](https://github.com/Hollowvyn/cognipace-v2/commit/7b0f4d414a71cb442194ac02b884f570f11f8365))

## [1.3.0](https://github.com/Hollowvyn/cognipace-v2/compare/v1.2.0...v1.3.0) (2026-09-13)


### Features

* **analytics:** ship locked nine-view dashboard ([#119](https://github.com/Hollowvyn/cognipace-v2/issues/119)) ([7558bd9](https://github.com/Hollowvyn/cognipace-v2/commit/7558bd93bb89096df3b5336137ab680f0351a27d))
* **overlay:** add compact YouTube Help search ([#150](https://github.com/Hollowvyn/cognipace-v2/issues/150)) ([8166113](https://github.com/Hollowvyn/cognipace-v2/commit/81661132e8837e4d34fc381d933dc9217f7e533d))
* **sync:** add GitHub token creation helper ([#151](https://github.com/Hollowvyn/cognipace-v2/issues/151)) ([d955609](https://github.com/Hollowvyn/cognipace-v2/commit/d9556090a5f7742da59d6ed148beb17fe2551cd7))
* **tracks:** count hard recall as completion ([#126](https://github.com/Hollowvyn/cognipace-v2/issues/126)) ([847d35a](https://github.com/Hollowvyn/cognipace-v2/commit/847d35a4fbadcd92727c5f009bb9938bc98405ac))


### Bug Fixes

* **analytics:** validate dashboard responses ([#148](https://github.com/Hollowvyn/cognipace-v2/issues/148)) ([44eb46e](https://github.com/Hollowvyn/cognipace-v2/commit/44eb46e3e2fcb0dfe502d075ae59712bb8a6fcff))
* **build:** bump drizzle-kit to 0.31 for CLI + orm 0.45 compat ([#145](https://github.com/Hollowvyn/cognipace-v2/issues/145)) ([20c3f31](https://github.com/Hollowvyn/cognipace-v2/commit/20c3f31f1aaa357b758cbf72cc160b5c05e45ac5))
* **build:** restore deterministic validation baseline ([#152](https://github.com/Hollowvyn/cognipace-v2/issues/152)) ([1b6db50](https://github.com/Hollowvyn/cognipace-v2/commit/1b6db500ea8b71994f9aa2828c635ad62e9e4909))
* **overlay:** contain expanded footer width ([#149](https://github.com/Hollowvyn/cognipace-v2/issues/149)) ([37c90ea](https://github.com/Hollowvyn/cognipace-v2/commit/37c90ea2a7556c2fc4a357d97d11a053c7366611))
* **tracks:** preserve curriculum order for next problem ([#157](https://github.com/Hollowvyn/cognipace-v2/issues/157)) ([4705bcc](https://github.com/Hollowvyn/cognipace-v2/commit/4705bccf38f2e08e28318f6bcf907ccb887aab22))
* **tracks:** reveal active group tab ([#153](https://github.com/Hollowvyn/cognipace-v2/issues/153)) ([ec4f81f](https://github.com/Hollowvyn/cognipace-v2/commit/ec4f81faacde63cae3eb7dce57cefae03fc4a856))

## [1.2.0](https://github.com/Hollowvyn/cognipace-v2/compare/v1.1.0...v1.2.0) (2026-08-21)


### Features

* **navigation:** make brand open overview ([#115](https://github.com/Hollowvyn/cognipace-v2/issues/115)) ([5adc69e](https://github.com/Hollowvyn/cognipace-v2/commit/5adc69eb06ba20abf0f1199d19b9fe83cf442993))


### Bug Fixes

* **backup:** use .strip() to accept stored settings written against older schema versions ([#109](https://github.com/Hollowvyn/cognipace-v2/issues/109)) ([3db696c](https://github.com/Hollowvyn/cognipace-v2/commit/3db696cf9d82b3562446ca07d69753cf77f756fd))

## [1.1.0](https://github.com/Hollowvyn/cognipace-v2/compare/v1.0.1...v1.1.0) (2026-06-14)


### Features

* overlay assessment recommendation component ([#8](https://github.com/Hollowvyn/cognipace-v2/issues/8)) ([#75](https://github.com/Hollowvyn/cognipace-v2/issues/75)) ([5d2c48f](https://github.com/Hollowvyn/cognipace-v2/commit/5d2c48f8e68d5034c527de5daa7fe888f413d04d))
* overlay recommendation hook for AI assessment ([#7](https://github.com/Hollowvyn/cognipace-v2/issues/7)) ([#74](https://github.com/Hollowvyn/cognipace-v2/issues/74)) ([4ddb218](https://github.com/Hollowvyn/cognipace-v2/commit/4ddb2186a0b681b1923fc28b4287317e3140e319))


### Bug Fixes

* **genai:** stabilize AI assessment recommendations ([#80](https://github.com/Hollowvyn/cognipace-v2/issues/80)) ([e067d03](https://github.com/Hollowvyn/cognipace-v2/commit/e067d037bfc6af0a60a617f061c4576c5a576259))

## [1.0.1](https://github.com/Hollowvyn/cognipace-v2/compare/v1.0.0...v1.0.1) (2026-06-07)


### Bug Fixes

* **sync:** make LeetCode open sync non-blocking ([#63](https://github.com/Hollowvyn/cognipace-v2/issues/63)) ([6650e6b](https://github.com/Hollowvyn/cognipace-v2/commit/6650e6b51c7a75eabb5963d0149e013e6fd00d8d))

## 1.0.0 (2026-06-07)


### Features

* add appearance settings control ([528ca41](https://github.com/Hollowvyn/cognipace-v2/commit/528ca41e34f35b671af28d310bada880bd59bd9b))
* add backup dashboard api ([25e7536](https://github.com/Hollowvyn/cognipace-v2/commit/25e7536b23768d35211d95ff0172faa11e375f2a))
* add backup file contracts ([50dfea2](https://github.com/Hollowvyn/cognipace-v2/commit/50dfea24f46a9b676a90a470d7a3e3cf0a07bdda))
* add backup repository ([f64e52f](https://github.com/Hollowvyn/cognipace-v2/commit/f64e52f9724a2608e7fad66757f29a28d02865ec))
* add backup service ([a3cc1cf](https://github.com/Hollowvyn/cognipace-v2/commit/a3cc1cf6431d978a652dcef8464ed5b4ca6e8ed6))
* add bulk problem metadata editing ([1db6fd4](https://github.com/Hollowvyn/cognipace-v2/commit/1db6fd4a223a30f328bc9995f2229d9736146255))
* add dashboard overview app shell payload ([d884695](https://github.com/Hollowvyn/cognipace-v2/commit/d884695f072fac7b96e61190adc7fb4c540d5c32))
* add dashboard sync header shortcuts ([8f97b22](https://github.com/Hollowvyn/cognipace-v2/commit/8f97b2290398c9842cfee78ec5f11ba441ff155c))
* add dashboard theme cycle button ([ae5329b](https://github.com/Hollowvyn/cognipace-v2/commit/ae5329b5e402256bb04243056abc526f46c26160))
* add deterministic assessment policy ([f358b9d](https://github.com/Hollowvyn/cognipace-v2/commit/f358b9d85a8ef8f2001f9ec5c86bd97cec45b2ca))
* add directional sync hooks ([6b20b7d](https://github.com/Hollowvyn/cognipace-v2/commit/6b20b7d256a9df1ff954bb8bcf3a10b6493dca45))
* add directional sync service actions ([b042eb9](https://github.com/Hollowvyn/cognipace-v2/commit/b042eb95715f269c022b75840c568bdb78f65781))
* add force gist sync dialogs ([02f75b7](https://github.com/Hollowvyn/cognipace-v2/commit/02f75b7086516518cd7035dafc1f35d05829d961))
* add github gist api client ([1e634fb](https://github.com/Hollowvyn/cognipace-v2/commit/1e634fbed2ce437b54142d1d869fe84e5c64da9e))
* add github sync service ([a6606e5](https://github.com/Hollowvyn/cognipace-v2/commit/a6606e5b90efe023bace8bb4bbac784df8534f42))
* add github sync settings panel ([c31fc76](https://github.com/Hollowvyn/cognipace-v2/commit/c31fc76705c0284021e237b1712fdd5397d69391))
* add grouped library track drafts to form ([f94c494](https://github.com/Hollowvyn/cognipace-v2/commit/f94c494798c30e3c9e0780b63dd6b67a994a7b18))
* add library selection track drafts ([a75d4f7](https://github.com/Hollowvyn/cognipace-v2/commit/a75d4f7814ebabac8264dc968d696534bc55b79f))
* add library track creation route ([8704899](https://github.com/Hollowvyn/cognipace-v2/commit/87048998ff7158e7e7e70e4f6f1a269465154c3e))
* add NormalizedPracticeState type and deriveNormalizedPracticeState ([c094111](https://github.com/Hollowvyn/cognipace-v2/commit/c09411164e85f1a5171415139f969ae3cfa4b663))
* add normalizedPracticeStateSchema; practiceDetailsSchema extends it ([51bd4a1](https://github.com/Hollowvyn/cognipace-v2/commit/51bd4a1eb27a2f00322fded85de964e52db32827))
* add practice core storage migration ([5991d26](https://github.com/Hollowvyn/cognipace-v2/commit/5991d26823676c125fb53a59c89d8c0b945fa1fb))
* add practice current log updates ([0d8c455](https://github.com/Hollowvyn/cognipace-v2/commit/0d8c455b94aa070acab38e4809022b2f8ee56aee))
* add practice details read model ([8159fdc](https://github.com/Hollowvyn/cognipace-v2/commit/8159fdcb892cdf734d65118038606ac99c2edc38))
* add practice progress summary rules ([78b52de](https://github.com/Hollowvyn/cognipace-v2/commit/78b52de2c64b087c6ecaee5fd43784e396e42111))
* add practice schedule controls ([d4a0e26](https://github.com/Hollowvyn/cognipace-v2/commit/d4a0e26361d341177dccbf33475b030802c8ed1b))
* add problem bulk actions ([65b7559](https://github.com/Hollowvyn/cognipace-v2/commit/65b75595e050492217d57b2c600feaf5bac58123))
* add problem create and edit modals ([cfb57fb](https://github.com/Hollowvyn/cognipace-v2/commit/cfb57fbd5ae5bb251a400c78c24369bcc62ec2ea))
* add problem row actions ([59edd70](https://github.com/Hollowvyn/cognipace-v2/commit/59edd70cf8eec65cbd53b9a4fb0a62947aff18bd))
* add problem topic and company editing ([3f2f4c8](https://github.com/Hollowvyn/cognipace-v2/commit/3f2f4c8d3ea328ce28f6f11f8dba0be8cf2de8a5))
* add serializeNormalizedPracticeState; remove serializePracticeSummary ([c186693](https://github.com/Hollowvyn/cognipace-v2/commit/c186693250656b7e200b77cf8184e9892088bc89))
* add settings data management ui ([4c84eb4](https://github.com/Hollowvyn/cognipace-v2/commit/4c84eb4e421c5228f3a7ca83702f86716035e1fb))
* add shared http transport ([cef7810](https://github.com/Hollowvyn/cognipace-v2/commit/cef7810f1027a3e63da7b92d0997592144063d43))
* add sync contracts and metadata ([c1952ca](https://github.com/Hollowvyn/cognipace-v2/commit/c1952caceb952b61d1187b70d229cd7ac85475a3))
* add theme cycle runtime method ([2717368](https://github.com/Hollowvyn/cognipace-v2/commit/2717368d0faf26a3b15b0c4b388b82d3737bed9f))
* add theme mode settings domain ([c1a0ab3](https://github.com/Hollowvyn/cognipace-v2/commit/c1a0ab3bad75bd87ac667954d7f703a78a9b4680))
* add topic graph storage ([b349e5e](https://github.com/Hollowvyn/cognipace-v2/commit/b349e5e5fa172fd9478f07bf3132da7a8133e597))
* add track create and edit modals ([27f968a](https://github.com/Hollowvyn/cognipace-v2/commit/27f968ad3b961a890083bd0f0e4102d16dea3d22))
* add track progress ledger ([43dc0a7](https://github.com/Hollowvyn/cognipace-v2/commit/43dc0a778c7a41eb070af53de3e4611ea334de6c))
* add track repository workspace writes ([304d40e](https://github.com/Hollowvyn/cognipace-v2/commit/304d40ea9d12389969baddb742c0fdc92440f5af))
* add track runtime contracts ([a4652b8](https://github.com/Hollowvyn/cognipace-v2/commit/a4652b80308f5e31a259def59637d890a26bc9b3))
* add track target status helper ([a9dcb0f](https://github.com/Hollowvyn/cognipace-v2/commit/a9dcb0fa6268ba918b86c56923405a6dc3a207ee))
* add trusted local secret store ([cc3ed91](https://github.com/Hollowvyn/cognipace-v2/commit/cc3ed91844bc7dcd09908815e1303d45d8e58b15))
* **analytics:** add analytics query key and cache invalidation wiring ([93c94b8](https://github.com/Hollowvyn/cognipace-v2/commit/93c94b89ef9324bf5540a805ce8c31717211dc36))
* **analytics:** add analytics repository with 4 focused queries ([7193c83](https://github.com/Hollowvyn/cognipace-v2/commit/7193c8384294082e6bece35379d16a9da7c536bc))
* **analytics:** add analytics service ([a752b37](https://github.com/Hollowvyn/cognipace-v2/commit/a752b372e8018c39d710fc83348bef8708878e43))
* **analytics:** add analytics Zod contracts ([402bb1b](https://github.com/Hollowvyn/cognipace-v2/commit/402bb1be40b2cc6ba1fa96e1a37965cf3d92a524))
* **analytics:** add analytics.getSummary to extension protocol map ([aa85e72](https://github.com/Hollowvyn/cognipace-v2/commit/aa85e7227f6d9d914e3bb6f94a4ad7b18cb2f72a))
* **analytics:** add buildDueForecast domain function ([531f22f](https://github.com/Hollowvyn/cognipace-v2/commit/531f22f5a637698d33dd9f0ae2422d5e539859b5))
* **analytics:** add buildRetentionProxy domain function ([9b9e6b8](https://github.com/Hollowvyn/cognipace-v2/commit/9b9e6b80b4ca72cdfd48907a71991aaeebda9ac7))
* **analytics:** add buildWeakProblems and buildAnalyticsSummary ([5478b30](https://github.com/Hollowvyn/cognipace-v2/commit/5478b306a76b30f044a705b485f19d2c08c8e5ea))
* **analytics:** add useAnalyticsSummary hook and barrel exports ([f07dc43](https://github.com/Hollowvyn/cognipace-v2/commit/f07dc43fded84d3260454a1e0fd9aa686c7673b3))
* **analytics:** register analytics.getSummary message handler ([c3bd52b](https://github.com/Hollowvyn/cognipace-v2/commit/c3bd52b00b383f22beb01caa46042795c2ae7a47))
* app-shell uses NormalizedPracticeState for queue items ([398128f](https://github.com/Hollowvyn/cognipace-v2/commit/398128fc36ecd462ceeca94e53bf3771a3e9f775))
* apply theme mode to overlay ([dba6527](https://github.com/Hollowvyn/cognipace-v2/commit/dba6527dcf74012f836e338303a303ab9ef11071))
* back up topic graph data ([a07bfbe](https://github.com/Hollowvyn/cognipace-v2/commit/a07bfbef88920a9a90b926a5a6386f6885a37889))
* build dashboard overview screen ([3fbe8dd](https://github.com/Hollowvyn/cognipace-v2/commit/3fbe8dd66567331fa42f5f2dc4e80fe23570ab83))
* build library table foundation ([7d8b1cb](https://github.com/Hollowvyn/cognipace-v2/commit/7d8b1cbfe432cce09712b4a21d5680d75659b1f2))
* build tracks workspace screen ([fa4d55a](https://github.com/Hollowvyn/cognipace-v2/commit/fa4d55ac51ece28b3265dbf70698c407a721b8b8))
* build tracks workspace service ([31372f1](https://github.com/Hollowvyn/cognipace-v2/commit/31372f1afe0b9b59bf43a5a4b08fb850b65ded8c))
* compact track group editor ([575da3a](https://github.com/Hollowvyn/cognipace-v2/commit/575da3a9c8263317070b8c9ab2525b8af252b43a))
* compact track problem membership editor ([b767586](https://github.com/Hollowvyn/cognipace-v2/commit/b7675864baac36f945a35b3752bf0b493de84a87))
* complete practice core queue flow ([5f5d4c3](https://github.com/Hollowvyn/cognipace-v2/commit/5f5d4c35962385fe038b6027c1b1ac98b24916d2))
* compose app-shell overlay practice payloads ([501f38f](https://github.com/Hollowvyn/cognipace-v2/commit/501f38f36aec4f3ed9fa30891a796f16cb31b1cf))
* create tracks from library selections ([3a72d05](https://github.com/Hollowvyn/cognipace-v2/commit/3a72d054eb41d5275a9f751bf2509bd2bbfc00d3))
* cycle theme mode in settings repository ([0ec4440](https://github.com/Hollowvyn/cognipace-v2/commit/0ec4440772e7902adf927f107c7f8d8edbd76d29))
* **db:** key problem catalog by slug ([26605fe](https://github.com/Hollowvyn/cognipace-v2/commit/26605fe0006a14823afc46868bfe2140a82a5a1f))
* define directional sync contracts ([4ec5b47](https://github.com/Hollowvyn/cognipace-v2/commit/4ec5b47ba5f3217b9f7a1620cb2b45f1587aff2b))
* expose directional sync runtime methods ([ded17df](https://github.com/Hollowvyn/cognipace-v2/commit/ded17df1b21f55e98961e494292e072773083e74))
* expose library selected row actions ([d703551](https://github.com/Hollowvyn/cognipace-v2/commit/d7035513261d6f5c354bb2f6910ac3b7a0acb4ed))
* expose practice progress summary ([f04a7a9](https://github.com/Hollowvyn/cognipace-v2/commit/f04a7a93badcfe05428be5b3d3885722ae35f6f1))
* expose practice review attempt ids ([49f3aaa](https://github.com/Hollowvyn/cognipace-v2/commit/49f3aaabfea665efd5f42b37c7d0f103df18c9e0))
* expose problem rows by slug ([c762dc5](https://github.com/Hollowvyn/cognipace-v2/commit/c762dc559ae11fa0d4e69563ea38f01e7882b1e8))
* expose topic parent rollups ([2e98257](https://github.com/Hollowvyn/cognipace-v2/commit/2e98257a1ebfed56fc46494ae46d5d6f4891968d))
* extension messaging uses NormalizedPracticeState for queue items ([cc3eb7f](https://github.com/Hollowvyn/cognipace-v2/commit/cc3eb7f9b2cea6344868177d7cb650b8ebe70316))
* LeetCode review assistant prompt and schema ([#5](https://github.com/Hollowvyn/cognipace-v2/issues/5)) ([#51](https://github.com/Hollowvyn/cognipace-v2/issues/51)) ([05dccc3](https://github.com/Hollowvyn/cognipace-v2/commit/05dccc36a5a1341c3fbcfb00ae1a562d2699c34a))
* make track progress schema track-owned ([ce4d913](https://github.com/Hollowvyn/cognipace-v2/commit/ce4d913cee4118e1bf1dd3446bc83064227aae0d))
* map dashboard overview view state ([b6be202](https://github.com/Hollowvyn/cognipace-v2/commit/b6be20206e8fe5aae36fed4201e8b4ae11e529e5))
* **messaging:** add reason to queue item schema, drop dailyGoal, add excludedCount and topRecommendation ([0a34257](https://github.com/Hollowvyn/cognipace-v2/commit/0a34257d6dadf7ebc5fd3a0d17757917e487caab))
* migrate backup track progress shape ([7327bac](https://github.com/Hollowvyn/cognipace-v2/commit/7327bacdf81cfa6d8def9580a1c760d4aa25f8d1))
* pass theme mode through app shell ([2f6f8a9](https://github.com/Hollowvyn/cognipace-v2/commit/2f6f8a96cdeca5c6daaaa8b04c3c8e7fbec62433))
* persist captured problem topics ([d271b4b](https://github.com/Hollowvyn/cognipace-v2/commit/d271b4bc89e0ae0573fd7f0718baa8f389cc469a))
* polish track progress and target summaries ([879b3c8](https://github.com/Hollowvyn/cognipace-v2/commit/879b3c8d82dd4fb45277d20ae7cfe2aa07ea5914))
* practice repository uses deriveNormalizedPracticeState ([3697239](https://github.com/Hollowvyn/cognipace-v2/commit/369723991f071ccba49353dbd13baaf5fcadcb80))
* PracticeDetails extends NormalizedPracticeState ([9cda5e6](https://github.com/Hollowvyn/cognipace-v2/commit/9cda5e6043b71b22eac04369f1d2dbe4c2bdde46))
* **practice:** wire study mode popup and overlay flow ([5fe5b24](https://github.com/Hollowvyn/cognipace-v2/commit/5fe5b24ee1bb8ec84f5fdb4aea9cacca65789ec1))
* problems library uses NormalizedPracticeState ([b425334](https://github.com/Hollowvyn/cognipace-v2/commit/b425334b37e15d981edd8e9131eec9e33d05ecf0))
* **problems:** add library data runtime surface ([1c24515](https://github.com/Hollowvyn/cognipace-v2/commit/1c24515e7d69264fadaec3bab65ca38cedbc82f9))
* **problems:** add library screen shell ([4b4e3fd](https://github.com/Hollowvyn/cognipace-v2/commit/4b4e3fd3f0860a374b51ed198612697a7910734f))
* **problems:** define slug-first library contracts ([a30ee82](https://github.com/Hollowvyn/cognipace-v2/commit/a30ee82b29d4d1aa5b61d80e0b5ae24920327e9b))
* queue uses NormalizedPracticeState instead of raw practice/card ([65bb321](https://github.com/Hollowvyn/cognipace-v2/commit/65bb3216ff8c016323ace01e595f86622738e14f))
* **queue:** add reason to QueueItem, excludedCount, new fallback, topRecommendation; drop dailyGoal ([867477b](https://github.com/Hollowvyn/cognipace-v2/commit/867477bc933daf6e9ca4730009c5bf17fea3f20c))
* read and write track-owned progress ([6f54473](https://github.com/Hollowvyn/cognipace-v2/commit/6f54473c050ede1b338769672c44f7942c75f62d))
* reconcile track progress in review workflow ([95e9d50](https://github.com/Hollowvyn/cognipace-v2/commit/95e9d503529c3e2600e743c09e625f51f3870151))
* refine tracks catalog actions ([5e8c92a](https://github.com/Hollowvyn/cognipace-v2/commit/5e8c92a2344fecea3829243709b9bcf9ca307c5f))
* refine tracks workspace controls ([9966905](https://github.com/Hollowvyn/cognipace-v2/commit/9966905196e7ae1e3aaaf96530d6a69ff9aeeb1b))
* replace sync now with directional settings actions ([c09bf58](https://github.com/Hollowvyn/cognipace-v2/commit/c09bf58f8de7e3c02a9676937c774b4d0d95903e))
* resolve problem topics through aliases ([a1aceda](https://github.com/Hollowvyn/cognipace-v2/commit/a1acedada289207390ebc47dcfaae4368d960e9f))
* runtime endpoint for AI assessment recommendation ([#6](https://github.com/Hollowvyn/cognipace-v2/issues/6)) ([#52](https://github.com/Hollowvyn/cognipace-v2/issues/52)) ([c0820d7](https://github.com/Hollowvyn/cognipace-v2/commit/c0820d738e53c5b5b02bcf1cfa0a201cf5612f21))
* seed track forms from library selections ([c119d82](https://github.com/Hollowvyn/cognipace-v2/commit/c119d824f7dbbdb74ea705967d52acbb0439028b))
* serialize track progress state ([a3f3bc4](https://github.com/Hollowvyn/cognipace-v2/commit/a3f3bc4414b731774f3fbf8be8addfbc5ef7410d))
* **settings:** add study settings workflow ([c82fbcf](https://github.com/Hollowvyn/cognipace-v2/commit/c82fbcf3ab8021f326ebd8232f314db1a06cb088))
* share practice progress metrics across app shell ([0bf9128](https://github.com/Hollowvyn/cognipace-v2/commit/0bf91289a0bba3d26f8015c1b0faae551875fa4f))
* show compact track target status in popup ([28bd044](https://github.com/Hollowvyn/cognipace-v2/commit/28bd0449742fb953ae1b481b68ca1a2681c38222))
* show track completion in problem rows ([004ddd4](https://github.com/Hollowvyn/cognipace-v2/commit/004ddd48aea5818967ab6e8caf4ca07c2da4c1ea))
* show track group scroll indicators ([071c1f9](https://github.com/Hollowvyn/cognipace-v2/commit/071c1f957e4733bceb322f6602a1ffb5f7208e00))
* **sync:** add auto retry metadata ([b6b9c6b](https://github.com/Hollowvyn/cognipace-v2/commit/b6b9c6b38114b275830b9d562485a7f7202b7fd0))
* **sync:** add safe open remote check ([630e08e](https://github.com/Hollowvyn/cognipace-v2/commit/630e08ef776291c5442170fc9a52938bdd767667))
* **sync:** check remote data on surface open ([f7176bc](https://github.com/Hollowvyn/cognipace-v2/commit/f7176bcce8962cbc000c0618ff9da73783bd78e4))
* **sync:** schedule automatic gist sync ([ac5c06c](https://github.com/Hollowvyn/cognipace-v2/commit/ac5c06c21d573f6bc76d4611dc28a515b35bdaf7))
* update practice feature public exports for normalized contract ([28684f0](https://github.com/Hollowvyn/cognipace-v2/commit/28684f0a052a44c0a9554a13e75c9daae14e2334))
* validate track target dates ([6dfeca4](https://github.com/Hollowvyn/cognipace-v2/commit/6dfeca4976989d108be5311d345dbb407c12ebf8))
* wire backup runtime methods ([6f7564d](https://github.com/Hollowvyn/cognipace-v2/commit/6f7564d24ec1e23cb111602cff86c433886a4b6e))
* wire dashboard overview route ([24a8aa0](https://github.com/Hollowvyn/cognipace-v2/commit/24a8aa0fac9284d40e02e413bc3b6fce29349c16))
* wire sync runtime handlers ([13b0433](https://github.com/Hollowvyn/cognipace-v2/commit/13b04336e6c82f4874c18fc73f269d0f634ecc9b))
* wire track runtime methods ([5681277](https://github.com/Hollowvyn/cognipace-v2/commit/5681277d7e8087be2c77fdbea6c7effe659baa1f))


### Bug Fixes

* account for mobile form modal height ([c078035](https://github.com/Hollowvyn/cognipace-v2/commit/c0780352454cdbba3a2d63e705a7c4f7b2bdda98))
* add overlay appearance test fixtures ([9119bb0](https://github.com/Hollowvyn/cognipace-v2/commit/9119bb0aaa7cd3f2ff613ad1073e3c65f297b210))
* align app shell queue item fixture state ([99c7037](https://github.com/Hollowvyn/cognipace-v2/commit/99c7037f1a4e0d177616afcf5428a9e705401ce7))
* align backup source metadata ([f5bb03e](https://github.com/Hollowvyn/cognipace-v2/commit/f5bb03e017e1238b9902188022c5e49a1235ef06))
* align library table interactions ([7560883](https://github.com/Hollowvyn/cognipace-v2/commit/7560883a1a65ad879e9cf6d77faca93566f25f53))
* align sync service results with contracts ([231db12](https://github.com/Hollowvyn/cognipace-v2/commit/231db1215d2574cb0bc1532c31ac4200341dbb5a))
* align track form editor panes ([c6d720a](https://github.com/Hollowvyn/cognipace-v2/commit/c6d720a9c624d2e71756e864fe0ba554cb4ece0e))
* align track form pane headers ([6cbe7bf](https://github.com/Hollowvyn/cognipace-v2/commit/6cbe7bf5e13fdf502d38da2d11ceb80bf4515b3f))
* align track target clear action ([fca3ad6](https://github.com/Hollowvyn/cognipace-v2/commit/fca3ad6a16fcdf64c6cf56756f43810d7acaa293))
* align track target helper contract ([88c0ee3](https://github.com/Hollowvyn/cognipace-v2/commit/88c0ee368d8e20c4fc6cd4248dd95f73f90b11d2))
* allow deleting any library problem ([c75634c](https://github.com/Hollowvyn/cognipace-v2/commit/c75634c8961e04b9be881b16ae4371bafccf1e0f))
* **analytics:** pass real difficulty to card snapshot, handle null lastReviewAt explicitly ([e40dc97](https://github.com/Hollowvyn/cognipace-v2/commit/e40dc97dddcc7ddc495caa7c70e7b28a0b90ec81))
* anchor library bulk actions ([c8b3860](https://github.com/Hollowvyn/cognipace-v2/commit/c8b38603b7ceae50f48d55a92a10abb4808f2354))
* avoid preselecting label options ([b4a9711](https://github.com/Hollowvyn/cognipace-v2/commit/b4a97111404030333c5305bddfe5ff9ea91abd25))
* avoid unsafe selected row test handler ([9bfbf83](https://github.com/Hollowvyn/cognipace-v2/commit/9bfbf83f6f30ab37d3f8f7f0abe1f1133ca1619d))
* balance track form editor columns ([049945b](https://github.com/Hollowvyn/cognipace-v2/commit/049945b460f70e0ed5f74d8e036bb60cc4a88ebf))
* clarify local data clear flow ([6cd0abf](https://github.com/Hollowvyn/cognipace-v2/commit/6cd0abf91cd87dc65f807883a74c6f2cc53483d1))
* clarify overview active track empty states ([7e365e8](https://github.com/Hollowvyn/cognipace-v2/commit/7e365e833d61c96935bffc26e5dd25edf50340bd))
* clear stale sync error on blocked pull ([b82163a](https://github.com/Hollowvyn/cognipace-v2/commit/b82163a50c5b4ed15e25a5171936369ac9d753c4))
* clear stale sync overwrite confirmation ([7cc5c45](https://github.com/Hollowvyn/cognipace-v2/commit/7cc5c45ad0147a1d035579dec3bae3ea539d18d7))
* clear track completion on schedule reset ([296a952](https://github.com/Hollowvyn/cognipace-v2/commit/296a952dcc4e7a06c66c792ea6bc5a668594a478))
* clear track completion on schedule reset ([21eeded](https://github.com/Hollowvyn/cognipace-v2/commit/21eeded313d028fcb9eb884f3d764fcba61ce04d))
* close confirmation dialogs from backdrop ([b9c9721](https://github.com/Hollowvyn/cognipace-v2/commit/b9c972137be099f60e8306ee334d44c009ec95ec))
* complete global theme selector validation ([ca7b608](https://github.com/Hollowvyn/cognipace-v2/commit/ca7b6080a7f0f5315d291e9999b2aead730f878f))
* contain form modal scrolling ([d6baf17](https://github.com/Hollowvyn/cognipace-v2/commit/d6baf17b803e25ec3a71e5f1d7f00173b39c2b23))
* contain track form row scrolling ([58ba1aa](https://github.com/Hollowvyn/cognipace-v2/commit/58ba1aaabb218985cb9640a94dd3b5c8f19838e2))
* derive popup practice state from active track ([cb89811](https://github.com/Hollowvyn/cognipace-v2/commit/cb89811a15d3a22c0da8fe8cc644e6fda645e86f))
* expand all tracks after catalog growth ([e6213fe](https://github.com/Hollowvyn/cognipace-v2/commit/e6213fecccbc97a47c80bb63ac475a55003f853c))
* expand invalid track group on submit ([a0c989f](https://github.com/Hollowvyn/cognipace-v2/commit/a0c989f9b0191c26050b0d0b9d2ca5a5d9d6f259))
* expand library rows on row click ([3a8348f](https://github.com/Hollowvyn/cognipace-v2/commit/3a8348fcdcc658bf63425d46968a1ad10fabee55))
* expose active track guidance states ([ab76e0e](https://github.com/Hollowvyn/cognipace-v2/commit/ab76e0e9a53dced3753d474af704a7bc705642be))
* expose modal content as a region ([5af8c7a](https://github.com/Hollowvyn/cognipace-v2/commit/5af8c7a5fdfeb23d0534780eb7afb5b4fab1ecea))
* expose track form actions as group ([7abc020](https://github.com/Hollowvyn/cognipace-v2/commit/7abc02022927f0c337c60d1a96a1703dd4918b95))
* expose track problem search results as list ([51651c1](https://github.com/Hollowvyn/cognipace-v2/commit/51651c1379769a229e15811fec89dc1e20b8fa86))
* fail duplicate track memberships before migration swap ([4ce7ab3](https://github.com/Hollowvyn/cognipace-v2/commit/4ce7ab3ef1ef08f667d8a4fc68965684effaee91))
* guard against duplicate track progress metric ([6c51aec](https://github.com/Hollowvyn/cognipace-v2/commit/6c51aec9265d8f7abbef422bc54dd1cb830b11d5))
* harden github sync service ([2dba146](https://github.com/Hollowvyn/cognipace-v2/commit/2dba1462e7eedb9bba7dc673ce02346413bb4725))
* harden runtime sender surface detection ([02ae050](https://github.com/Hollowvyn/cognipace-v2/commit/02ae05083cf70a73ae043461ce5bd35db98c32b5))
* improve incomplete track badge contrast ([00f891b](https://github.com/Hollowvyn/cognipace-v2/commit/00f891b4de6d21c1b0c49ec210bdd2f648aa1707))
* keep dashboard theme control nonblocking ([b52e00d](https://github.com/Hollowvyn/cognipace-v2/commit/b52e00ddf1917e9cafe0bcd46cad8f0bd0f62a7d))
* keep empty appearance patch as no-op ([e7c9195](https://github.com/Hollowvyn/cognipace-v2/commit/e7c91953b165d4ee342f1511297f3b28ef12047c))
* keep topic backups compatible with graph timestamps ([949c1b7](https://github.com/Hollowvyn/cognipace-v2/commit/949c1b78aee5c76a677c024d36e76ded2d60188d))
* keep track form actions reachable ([84f2ae5](https://github.com/Hollowvyn/cognipace-v2/commit/84f2ae58122bc6feb47f27a313465039c8364539))
* keep track problem suggestions open ([3d90c20](https://github.com/Hollowvyn/cognipace-v2/commit/3d90c2044b9c7bfb6705b3a9195379ac4a94b3e6))
* key sync overwrite confirmation to status ([1045d28](https://github.com/Hollowvyn/cognipace-v2/commit/1045d280572f45db93c957892ad9108dd956d057))
* lead library rows with disclosure ([3f0f258](https://github.com/Hollowvyn/cognipace-v2/commit/3f0f2588ff2509f0c421ee4af6511a73d37528a5))
* lock practice override semantics ([681c9d3](https://github.com/Hollowvyn/cognipace-v2/commit/681c9d3a1b9f6e8cb877a99195e0fe09e888dd83))
* make directional sync outcomes explicit ([a364f1f](https://github.com/Hollowvyn/cognipace-v2/commit/a364f1f135d431d2e1835fda31eb9f8adbb0e2f0))
* make popover surfaces opaque ([a39ba8d](https://github.com/Hollowvyn/cognipace-v2/commit/a39ba8d11ee74ec5c75ab4d8b10cb02ef7510b66))
* make track group cards clickable ([88c38ce](https://github.com/Hollowvyn/cognipace-v2/commit/88c38ceec61013862fa502f3d915198c3b29c01b))
* make track problem search autocomplete only ([77a10d5](https://github.com/Hollowvyn/cognipace-v2/commit/77a10d5221bb9c58cdab430f0d0f2ac581eaba94))
* make track problem search rows clickable ([31122c1](https://github.com/Hollowvyn/cognipace-v2/commit/31122c152ed7e94dc03dee25499f92b038e9a816))
* mark connect gist pulls as pull results ([1d76a61](https://github.com/Hollowvyn/cognipace-v2/commit/1d76a618f2a227c9335b6f090026634f629c2e74))
* mark dirty gist connect as confirmation required ([3da620f](https://github.com/Hollowvyn/cognipace-v2/commit/3da620f6e0df44e248d2694c0ba0f0fb33c86514))
* move track problem search above editor ([5d9b4ef](https://github.com/Hollowvyn/cognipace-v2/commit/5d9b4ef1e6290da3137162c83e3b5c5978f8f1ab))
* outline track form scroll surfaces ([ff1c806](https://github.com/Hollowvyn/cognipace-v2/commit/ff1c806fd0f6394308acf7e1bbde2ac703803457))
* preserve backup validation metadata ([92c0744](https://github.com/Hollowvyn/cognipace-v2/commit/92c0744a01972cd64a579829e6d2ff64e8643be9))
* preserve completed track progress on later hard reviews ([61635b8](https://github.com/Hollowvyn/cognipace-v2/commit/61635b810550a98b39f3138b5112f29b92781ba1))
* preserve track completion compatibility export ([ad0a6e6](https://github.com/Hollowvyn/cognipace-v2/commit/ad0a6e610d396e415403b4b9a65c2549d2ab3466))
* prevent track form search enter submit ([ad6e06d](https://github.com/Hollowvyn/cognipace-v2/commit/ad6e06d851eb00517deb23b4560a64ea70dd02fb))
* prevent track group rows from stretching ([2a8bba1](https://github.com/Hollowvyn/cognipace-v2/commit/2a8bba1b0d95ceefc06cfd50e9891afd22976037))
* problem-library-columns uses state.retrievability ([d484e76](https://github.com/Hollowvyn/cognipace-v2/commit/d484e7645bae6c0df1f5d64922ae46261771b6d8))
* queue external sync actions ([fd140c9](https://github.com/Hollowvyn/cognipace-v2/commit/fd140c94f8ce64e773d546e277e8360f4f2f869a))
* queue mutation sync work ([e445fe8](https://github.com/Hollowvyn/cognipace-v2/commit/e445fe8f22849fac0b1b4e3caa0ce44f40fccf28))
* refine backup import restore feedback ([55151f3](https://github.com/Hollowvyn/cognipace-v2/commit/55151f34636dd7ef34a3f3f39c2a8ef79027cb24))
* refresh sync status after actions ([452782d](https://github.com/Hollowvyn/cognipace-v2/commit/452782dc69036ad9a08b24890a5188d175856640))
* remove duplicate today queue heading ([0fa8887](https://github.com/Hollowvyn/cognipace-v2/commit/0fa88870a84a9ce3bdb81a79eeb44a81ca746129))
* remove stale smart sync paths ([2feb373](https://github.com/Hollowvyn/cognipace-v2/commit/2feb373476abcc46550ab287d7db27c37795f74a))
* require explicit sync after connecting gist ([265f41a](https://github.com/Hollowvyn/cognipace-v2/commit/265f41a078bf87ea97846caa12a404807c5eab33))
* require predicate sync invalidation ([061a710](https://github.com/Hollowvyn/cognipace-v2/commit/061a71014e0b7e60da0f452f1bb7d62177c2a0d2))
* serialize mutation sync scheduling ([d26e09b](https://github.com/Hollowvyn/cognipace-v2/commit/d26e09bd5eeaf35510d22b18f601b21597ab6715))
* **settings:** show timing target input labels ([0612c67](https://github.com/Hollowvyn/cognipace-v2/commit/0612c67d2679b301ff05638bd58ce353bca9eff2))
* **settings:** tighten timing target labels ([6d9ccf9](https://github.com/Hollowvyn/cognipace-v2/commit/6d9ccf9bcd03bfd83071dffe1c9cce33971944fa))
* share active track guidance selection ([a8aa2ce](https://github.com/Hollowvyn/cognipace-v2/commit/a8aa2ce4b182180a11a0a000745732c73d8c98ff))
* show dashboard sync feedback ([8e1eec8](https://github.com/Hollowvyn/cognipace-v2/commit/8e1eec8d6d5c8255793f7cc7757fe156e85c22c7))
* show protected delete row action ([cc5ed00](https://github.com/Hollowvyn/cognipace-v2/commit/cc5ed000efb1415f84eabcd7b8f9fbc5cf41c37e))
* show reset backup export success on button ([a9e0f50](https://github.com/Hollowvyn/cognipace-v2/commit/a9e0f50ece3e1cf1d00f83968931538b730b1a55))
* simplify dashboard modal exits ([6b42445](https://github.com/Hollowvyn/cognipace-v2/commit/6b424453ae5a26f69dad73e525e25e97fd59891c))
* simplify library filter footer ([5d2d239](https://github.com/Hollowvyn/cognipace-v2/commit/5d2d239f1511e3461b726b1982236f5cc1e582fe))
* simplify track form rows ([ea7924a](https://github.com/Hollowvyn/cognipace-v2/commit/ea7924a22ac8fedd24a23d38cd9ab60de0eb70d3))
* skip track progress in free practice ([7ae618f](https://github.com/Hollowvyn/cognipace-v2/commit/7ae618fd692c18f78b5380d5efb2455f7aa45661))
* stabilize track date input tests ([2937324](https://github.com/Hollowvyn/cognipace-v2/commit/293732467b42732f8a90531c04c7166f64c50f14))
* stabilize track target date polish ([b199dff](https://github.com/Hollowvyn/cognipace-v2/commit/b199dff23b9bf5b9777fab9172b293c20add1b6c))
* stabilize tracks workspace integration ([292f561](https://github.com/Hollowvyn/cognipace-v2/commit/292f561888ab4f80e651789691590e97682955b7))
* **storage:** serialize db mutations and invalidation flushes ([39eb7f7](https://github.com/Hollowvyn/cognipace-v2/commit/39eb7f70272fcaa78ef6c4c6dbc83608bc731b14))
* streamline problem label selection ([d1bd543](https://github.com/Hollowvyn/cognipace-v2/commit/d1bd543a9d0406fa0f3f6c6260fbad283bce9796))
* **sync:** expose open check via feature surface ([2807af9](https://github.com/Hollowvyn/cognipace-v2/commit/2807af910dbbb8c5c2321c93985c800d2460c91b))
* **sync:** narrow auto retry delay ([0cb2fa7](https://github.com/Hollowvyn/cognipace-v2/commit/0cb2fa7de85a5842d03d62e2f71069ed3f852eb4))
* **sync:** satisfy alarm scheduler lint ([f43a04d](https://github.com/Hollowvyn/cognipace-v2/commit/f43a04dc130479aea9d4b39b85bbe73a6583e7ac))
* tighten library selection draft helper ([8e4ce6c](https://github.com/Hollowvyn/cognipace-v2/commit/8e4ce6c114b73c869b275d57cfacdf930e9a1f30))
* tighten sync envelope contracts ([ad3cee6](https://github.com/Hollowvyn/cognipace-v2/commit/ad3cee642d10a99f42ddc7bfb40c5184a0d770b4))
* toggle all tracks from header row ([e98bf81](https://github.com/Hollowvyn/cognipace-v2/commit/e98bf811daa9a2c38c7e01988de1cf5d9632a134))
* type track progress test matchers ([b377554](https://github.com/Hollowvyn/cognipace-v2/commit/b377554423c1b00c4b7ca603aaca1a787029128e))
* update overlay theme test fixtures ([3d7e84a](https://github.com/Hollowvyn/cognipace-v2/commit/3d7e84a0931c3f6cb8d5ef96c120a222fb4e4d39))
* use danger tone for incomplete track badge ([54d9576](https://github.com/Hollowvyn/cognipace-v2/commit/54d95762fa48f1c4752e12b5e7d683ec971ebbc1))
* use local today for track date inputs ([32e4a9f](https://github.com/Hollowvyn/cognipace-v2/commit/32e4a9f234073937f38bba8ffa234db1acaee40e))
* use problems domain difficulty values ([631dea1](https://github.com/Hollowvyn/cognipace-v2/commit/631dea1948f0e21b7b6b84a64f657a029a2a0888))
* use track completion union as source of truth ([3ca3540](https://github.com/Hollowvyn/cognipace-v2/commit/3ca354045813622b60bf87077417acd8582fbe18))
* validate backup track progress references ([b72dbae](https://github.com/Hollowvyn/cognipace-v2/commit/b72dbae89da9eed1ceb5c5c5ffa71f5bf189cfa3))
* validate connected gist before manual sync ([6d87a4a](https://github.com/Hollowvyn/cognipace-v2/commit/6d87a4a016ffe80d126d8e537409830f59fb6128))
* validate track draft timestamps strictly ([a639ba4](https://github.com/Hollowvyn/cognipace-v2/commit/a639ba424246f2f2ec00d88cfd07d47e36dc9fd2))


### Performance Improvements

* **analytics:** push review stats aggregation to SQL, cap weak candidates ([2cc7e9e](https://github.com/Hollowvyn/cognipace-v2/commit/2cc7e9e7344ba2e1bbf1cb7dc1b83a754a37a3e5))

## Changelog

Release notes are maintained by Release Please from Conventional Commit squash
commits.
