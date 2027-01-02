# Changelog

## [0.6.2](https://github.com/sektek/utility-belt/compare/v0.6.1...v0.6.2) (2027-01-02)

### Features

* **typed-event-emitter:** add onAny, offAny and onceAny ([#129](https://github.com/sektek/utility-belt/issues/129)) ([d473d29](https://github.com/sektek/utility-belt/commit/d473d29a80e8e185fc4f4604474e0152262f8ec2))
* **utility-belt:** add Feature and Execution types ([#131](https://github.com/sektek/utility-belt/issues/131)) ([dd2d353](https://github.com/sektek/utility-belt/commit/dd2d353b9bb59103f3c1552c242130a9d11392f9))

## [0.6.1](https://github.com/sektek/utility-belt/compare/v0.6.0...v0.6.1) (2026-12-29)

### Features

* **http-operator:** allow replacing fetch independently ([#121](https://github.com/sektek/utility-belt/issues/121)) ([a9ad640](https://github.com/sektek/utility-belt/commit/a9ad640c0543b1f941adda3057d6cd8c10c57662))
* **process-manager:** allow independent startup and shutdown strategies ([#116](https://github.com/sektek/utility-belt/issues/116)) ([7860b1e](https://github.com/sektek/utility-belt/commit/7860b1efda5b0d11216a1ab92be22c32817033db))

### Bug Fixes

* **abstract-service:** deduplicate default service transitions ([#120](https://github.com/sektek/utility-belt/issues/120)) ([eb9ddb7](https://github.com/sektek/utility-belt/commit/eb9ddb745b89c72c66967e8f02db16a1517b61bd))
* **process-manager:** guard process signal access ([#117](https://github.com/sektek/utility-belt/issues/117)) ([47a0ac6](https://github.com/sektek/utility-belt/commit/47a0ac6c7ce7541056f5aede185ada2abe50f074))
* **process-manager:** publish in-flight transitions before invoking strategies ([#118](https://github.com/sektek/utility-belt/issues/118)) ([f33452a](https://github.com/sektek/utility-belt/commit/f33452a59b7bafddb772d41578d6822fa9fc38ab))
* **queue:** skip redundant queue starts ([#119](https://github.com/sektek/utility-belt/issues/119)) ([95cc2a2](https://github.com/sektek/utility-belt/commit/95cc2a2d8625b7c89c99b97d9106c0c3bb08e9ff))

## [0.6.0](https://github.com/sektek/utility-belt/compare/v0.5.0...v0.6.0) (2026-12-27)

### ⚠ BREAKING CHANGES

* **typed-event-emitter:** eventNames() includes emittedEvent:error in its return type. Widen explicitly typed arrays or filter the diagnostic name to retain a subclass-only array.

* refactor(typed-event-emitter): rely on toError for listener failures

### Bug Fixes

* **to-error:** preserve causes that cannot be converted to strings ([#107](https://github.com/sektek/utility-belt/issues/107)) ([27827c0](https://github.com/sektek/utility-belt/commit/27827c0541b3be1725689bae8a5a2bc98108952a))
* **typed-event-emitter:** contain synchronous listener failures ([#104](https://github.com/sektek/utility-belt/issues/104)) ([03662c9](https://github.com/sektek/utility-belt/commit/03662c958c622ce1a7f842be34a88c8193d08028))
* **typed-event-emitter:** report rejected listener promises ([#105](https://github.com/sektek/utility-belt/issues/105)) ([a225d37](https://github.com/sektek/utility-belt/commit/a225d37b0b5a1750ab6c983541fc35ccd2dd2d32))

## [0.5.0](https://github.com/sektek/utility-belt/compare/v0.4.10...v0.5.0) (2026-12-27)

### ⚠ BREAKING CHANGES

* **queue:** type Queue event emission (#100)
* **abstract-service:** type AbstractService event emission (#99)
* **process-manager:** type ProcessManager event emission (#98)
* **http-operator:** type HttpOperator event emission (#97)
* **filtering-iterable-provider:** type FilteringIterableProvider event emission (#96)
* **filtering-provider:** type FilteringProvider event emission (#95)
* **processing-provider:** type ProcessingProvider event emission (#94)
* **processing-iterable-provider:** type ProcessingIterableProvider event emission (#93)
* **error-handler:** accept callbacks with arbitrary return values (#102)

### Features

* **error-handler:** accept callbacks with arbitrary return values ([#102](https://github.com/sektek/utility-belt/issues/102)) ([607ff1b](https://github.com/sektek/utility-belt/commit/607ff1bcff409e506472daa64bfe1fe9d3f65f73))
* **events:** introduce a shared phantom event map for EventEmitter3 ([#91](https://github.com/sektek/utility-belt/issues/91)) ([1889fd9](https://github.com/sektek/utility-belt/commit/1889fd98ed76936ba4d9997bfbeb772068d70350))

### Bug Fixes

* **abstract-service:** type AbstractService event emission ([#99](https://github.com/sektek/utility-belt/issues/99)) ([cd6a6bd](https://github.com/sektek/utility-belt/commit/cd6a6bd40a4079508d3e18f69a606d8321e9faac))
* **filtering-iterable-provider:** type FilteringIterableProvider event emission ([#96](https://github.com/sektek/utility-belt/issues/96)) ([d7eb153](https://github.com/sektek/utility-belt/commit/d7eb153c3a89acb9c4ed1dd2af90b5fdd6e6436d))
* **filtering-provider:** type FilteringProvider event emission ([#95](https://github.com/sektek/utility-belt/issues/95)) ([b36aa3f](https://github.com/sektek/utility-belt/commit/b36aa3f4a92a5f2c418b5d2fb9269008632ad417))
* **http-operator:** type HttpOperator event emission ([#97](https://github.com/sektek/utility-belt/issues/97)) ([0fc10bb](https://github.com/sektek/utility-belt/commit/0fc10bbc1a5c696d49a2a3d5bf4e00841fa63b7f))
* **process-manager:** type ProcessManager event emission ([#98](https://github.com/sektek/utility-belt/issues/98)) ([c9248ed](https://github.com/sektek/utility-belt/commit/c9248edc2167d05de8c6fcf915302fb863ba9b01))
* **processing-iterable-provider:** type ProcessingIterableProvider event emission ([#93](https://github.com/sektek/utility-belt/issues/93)) ([8141c25](https://github.com/sektek/utility-belt/commit/8141c25084490fcd6dbee9e7b6111a162d459205))
* **processing-provider:** type ProcessingProvider event emission ([#94](https://github.com/sektek/utility-belt/issues/94)) ([f61f6d9](https://github.com/sektek/utility-belt/commit/f61f6d9e50c0b4ff91cb7b673b192a007274239f))
* **queue:** type Queue event emission ([#100](https://github.com/sektek/utility-belt/issues/100)) ([7ea9002](https://github.com/sektek/utility-belt/commit/7ea90022d92bd933aa3af08f7d82b7c157131ecd))

## [0.4.10](https://github.com/sektek/utility-belt/compare/v0.4.9...v0.4.10) (2026-12-26)

### Features

* **repository:** support declaration merging for Repository ([#88](https://github.com/sektek/utility-belt/issues/88)) ([981d6e2](https://github.com/sektek/utility-belt/commit/981d6e29e8d7299c868b575476d6584808a65b42))

## [0.4.9](https://github.com/sektek/utility-belt/compare/v0.4.8...v0.4.9) (2026-12-06)

### Features

* **utility-belt:** handle predicate errors in FilteringIterableProvider ([#81](https://github.com/sektek/utility-belt/issues/81)) ([119d9db](https://github.com/sektek/utility-belt/commit/119d9dbe5aecd1c643aa5348064af08648437695))
* **utility-belt:** handle processor errors in ProcessingIterableProvider ([#80](https://github.com/sektek/utility-belt/issues/80)) ([a25df21](https://github.com/sektek/utility-belt/commit/a25df213028f7b6da43d070a83c25217bfd6cc08))

## [0.4.8](https://github.com/sektek/utility-belt/compare/v0.4.7...v0.4.8) (2026-12-05)

### Features

* **utility-belt:** add IgnoreErrorHandler ([#78](https://github.com/sektek/utility-belt/issues/78)) ([7819ca2](https://github.com/sektek/utility-belt/commit/7819ca23c32db67310ad9491b2da1f3dd95f3b43))
* **utility-belt:** add RethrowErrorHandler ([#77](https://github.com/sektek/utility-belt/issues/77)) ([3aea0b6](https://github.com/sektek/utility-belt/commit/3aea0b6a106d5992d7e3cb4816079008a011c0d8))

## [0.4.7](https://github.com/sektek/utility-belt/compare/v0.4.6...v0.4.7) (2026-11-29)

### Features

* **utility-belt:** emit processed event from ProcessingIterableProvider ([#74](https://github.com/sektek/utility-belt/issues/74)) ([d2c4836](https://github.com/sektek/utility-belt/commit/d2c4836a664663f4e55594c934b9cf13b434ee7f))

## [0.4.6](https://github.com/sektek/utility-belt/compare/v0.4.5...v0.4.6) (2026-11-29)

### Features

* **utility-belt:** emit processed event from ProcessingProvider ([#73](https://github.com/sektek/utility-belt/issues/73)) ([083246f](https://github.com/sektek/utility-belt/commit/083246f4943afed600812c36aa492a4095ffbf67))

## [0.4.5](https://github.com/sektek/utility-belt/compare/v0.4.4...v0.4.5) (2026-11-29)

### Features

* **utility-belt:** add FilteringProvider ([#76](https://github.com/sektek/utility-belt/issues/76)) ([ed5e764](https://github.com/sektek/utility-belt/commit/ed5e7642fe3a7a3c861d4dec639625512aaec5fb))
* **utility-belt:** emit accepted and rejected events from FilteringIterableProvider ([#75](https://github.com/sektek/utility-belt/issues/75)) ([7680ff2](https://github.com/sektek/utility-belt/commit/7680ff231e2790e6f66ea2f8cc366ba310301b35))

## [0.4.4](https://github.com/sektek/utility-belt/compare/v0.4.3...v0.4.4) (2026-11-25)

### Features

* **utility-belt:** add nothing OptionalProviderFn ([#72](https://github.com/sektek/utility-belt/issues/72)) ([3a7ce2d](https://github.com/sektek/utility-belt/commit/3a7ce2d65732d441a3d4a135bfa239b73ff36f92))

## [0.4.3](https://github.com/sektek/utility-belt/compare/v0.4.2...v0.4.3) (2026-11-25)

### Features

* **utility-belt:** add ConditionalProvider ([#68](https://github.com/sektek/utility-belt/issues/68)) ([d27aae6](https://github.com/sektek/utility-belt/commit/d27aae6333d1a9353bc0a8a9eecf77ea8e1c20bd))

## [0.4.2](https://github.com/sektek/utility-belt/compare/v0.4.1...v0.4.2) (2026-11-25)

### Features

* **utility-belt:** add UndefinedProvider ([#71](https://github.com/sektek/utility-belt/issues/71)) ([9f2a3c9](https://github.com/sektek/utility-belt/commit/9f2a3c93c3688d8672cc2e30348ee83b30fd7bba))

## [0.4.1](https://github.com/sektek/utility-belt/compare/v0.4.0...v0.4.1) (2026-11-24)

### Features

* **utility-belt:** add toError helper ([#67](https://github.com/sektek/utility-belt/issues/67)) ([f494e0d](https://github.com/sektek/utility-belt/commit/f494e0dc304b41a8a8b3db64fc7aa3a295ba7da2))

## [0.4.0](https://github.com/sektek/utility-belt/compare/v0.3.10...v0.4.0) (2026-11-23)

### ⚠ BREAKING CHANGES

* **utility-belt:** require lifecycle events on Startable and Stoppable (#62)

### Features

* **utility-belt:** add lifecycle event types ([#58](https://github.com/sektek/utility-belt/issues/58)) ([15c7edd](https://github.com/sektek/utility-belt/commit/15c7edd519bf0c17ff2e7380fb99ec8388bcaa4a))
* **utility-belt:** add stopOnError option to ProcessManager start ([#64](https://github.com/sektek/utility-belt/issues/64)) ([e2da1b1](https://github.com/sektek/utility-belt/commit/e2da1b12d0d0dbe49d1215f9b91e3e88ae55a191))
* **utility-belt:** emit lifecycle events from AbstractService ([#59](https://github.com/sektek/utility-belt/issues/59)) ([e370efd](https://github.com/sektek/utility-belt/commit/e370efd0c4211ba5b12e45f28c3b5d1ca41c8a1f))
* **utility-belt:** emit lifecycle events from ProcessManager ([#61](https://github.com/sektek/utility-belt/issues/61)) ([f051536](https://github.com/sektek/utility-belt/commit/f051536c15c4bbccd5925a2e2c9e641721c8735c))
* **utility-belt:** emit lifecycle events from Queue ([#60](https://github.com/sektek/utility-belt/issues/60)) ([16851e5](https://github.com/sektek/utility-belt/commit/16851e5119281877e18e79085f414ced37496d4e))
* **utility-belt:** extract StartableOptions and StoppableOptions ([#57](https://github.com/sektek/utility-belt/issues/57)) ([5ea2199](https://github.com/sektek/utility-belt/commit/5ea21996da6a1eef1256764bfec9e05c7265a149))
* **utility-belt:** require lifecycle events on Startable and Stoppable ([#62](https://github.com/sektek/utility-belt/issues/62)) ([5c1bef2](https://github.com/sektek/utility-belt/commit/5c1bef2a40aa3d145da8facd2d05f72e2a396824))

### Bug Fixes

* **utility-belt:** make ProcessManager start and stop idempotent ([#63](https://github.com/sektek/utility-belt/issues/63)) ([6520e41](https://github.com/sektek/utility-belt/commit/6520e41b1ede52cd60cb7025a68beaa31892853f))

## [0.3.10](https://github.com/sektek/utility-belt/compare/v0.3.9...v0.3.10) (2026-11-03)

### Features

* **utility-belt:** add ResourceNotFoundError and NotFoundHandlingProvider ([#56](https://github.com/sektek/utility-belt/issues/56)) ([319b7ae](https://github.com/sektek/utility-belt/commit/319b7ae6b40361cdf4d06e135b1d77d70a0122be))

## [0.3.9](https://github.com/sektek/utility-belt/compare/v0.3.8...v0.3.9) (2026-10-25)

### Features

* **utility-belt:** add FilteringIterableProvider ([#54](https://github.com/sektek/utility-belt/issues/54)) ([b879115](https://github.com/sektek/utility-belt/commit/b8791154984eba095a3763722f56452fe33b7408))

## [0.3.8](https://github.com/sektek/utility-belt/compare/v0.3.7...v0.3.8) (2026-10-25)

### Features

* **utility-belt:** add ProcessingIterableProvider ([#53](https://github.com/sektek/utility-belt/issues/53)) ([be229d9](https://github.com/sektek/utility-belt/commit/be229d98231cf020f61ae4a4ed55b52f5381715c))

## [0.3.7](https://github.com/sektek/utility-belt/compare/v0.3.6...v0.3.7) (2026-10-08)

### Features

* HttpOperator: accept URL object for the url option ([#50](https://github.com/sektek/utility-belt/issues/50)) ([52688cf](https://github.com/sektek/utility-belt/commit/52688cf6fe3cfa42374b193124e73fb5c8b6d469))

## [0.3.6](https://github.com/sektek/utility-belt/compare/v0.3.5...v0.3.6) (2026-09-19)

### Features

* new providers and predicates ([#49](https://github.com/sektek/utility-belt/issues/49)) ([47486a3](https://github.com/sektek/utility-belt/commit/47486a390c8234e51d0c39937590433163be6bb1))

## [0.3.5](https://github.com/sektek/utility-belt/compare/v0.3.4...v0.3.5) (2026-08-15)

### Features

* add isError predicate ([#48](https://github.com/sektek/utility-belt/issues/48)) ([fe4a850](https://github.com/sektek/utility-belt/commit/fe4a850645c484b5e7c84af025f4ddc3bd448590))

## [0.3.4](https://github.com/sektek/utility-belt/compare/v0.3.3...v0.3.4) (2026-08-15)

### Bug Fixes

* add ProcessManager.remove() to release per-instance signal listeners ([#47](https://github.com/sektek/utility-belt/issues/47)) ([14a1651](https://github.com/sektek/utility-belt/commit/14a16518bbea17f19003596e46c499fa206e7e6f))

## [0.3.3](https://github.com/sektek/utility-belt/compare/v0.3.2...v0.3.3) (2026-07-25)

### Features

* predicate utils isStartable and isStoppable ([#45](https://github.com/sektek/utility-belt/issues/45)) ([8946eeb](https://github.com/sektek/utility-belt/commit/8946eeb2f31f469ea79cd692a39cb678775ed6de))

## [0.3.2](https://github.com/sektek/utility-belt/compare/v0.3.1...v0.3.2) (2026-04-19)

### Features

* AbstractComponent extends EventEmitter for browser-compatible event emission ([#44](https://github.com/sektek/utility-belt/issues/44)) ([8db07a0](https://github.com/sektek/utility-belt/commit/8db07a05610c1c0a41988f9f5478290e90be0f3f))

## [0.3.1](https://github.com/sektek/utility-belt/compare/v0.3.0...v0.3.1) (2026-04-19)

### Features

* replace Node events with eventemitter3 for browser compatibility ([#43](https://github.com/sektek/utility-belt/issues/43)) ([46651d5](https://github.com/sektek/utility-belt/commit/46651d53ce676a5223dac75f8752f757db87892a))

## [0.3.0](https://github.com/sektek/utility-belt/compare/v0.2.7...v0.3.0) (2026-04-05)

### ⚠ BREAKING CHANGES

* Rename DefaultProvider to FallbackProvider (#41)

### Features

* Rename DefaultProvider to FallbackProvider ([#41](https://github.com/sektek/utility-belt/issues/41)) ([17fee6b](https://github.com/sektek/utility-belt/commit/17fee6b5d48cee2cad3eb0026cd1fa5c2ede2332))

## [0.2.7](https://github.com/sektek/utility-belt/compare/v0.2.6...v0.2.7) (2026-04-05)

### Features

* added logging to ProcessManager ([55ceb09](https://github.com/sektek/utility-belt/commit/55ceb09a04daa3f46d6159d1de4c15f109fffa67))
* DefaultLoggerProvider ([cb8f1b4](https://github.com/sektek/utility-belt/commit/cb8f1b4c74d34852e63e32008d211c40b84ab2f6))
* implement AbstractComponent and AbstractService ([891b3f4](https://github.com/sektek/utility-belt/commit/891b3f4e53a075f3ea1fa45afed9b1ebd74c7438))

### Bug Fixes

* correct interface for SyncProviderFn ([b7dd5eb](https://github.com/sektek/utility-belt/commit/b7dd5eb04a2a40b2274a3bc6ffdb67174be2f9dc))

## [0.2.6](https://github.com/sektek/utility-belt/compare/v0.2.5...v0.2.6) (2026-04-02)

### Features

* Add initialValue option to Store.get ([#38](https://github.com/sektek/utility-belt/issues/38)) ([17ecae8](https://github.com/sektek/utility-belt/commit/17ecae82dfa121c9ac60d00236471fbc28ee3e68))

## [0.2.5](https://github.com/sektek/utility-belt/compare/v0.2.4...v0.2.5) (2026-03-29)

## [0.2.4](https://github.com/sektek/utility-belt/compare/v0.2.3...v0.2.4) (2026-03-28)

### Features

* Add Named type and Process Manager implementation ([#35](https://github.com/sektek/utility-belt/issues/35)) ([2886462](https://github.com/sektek/utility-belt/commit/2886462f37cfe22953325e439e0b34f9768fa4e3))

## [0.2.3](https://github.com/sektek/utility-belt/compare/v0.2.2...v0.2.3) (2026-03-21)

### Bug Fixes

* shrink down package size ([#34](https://github.com/sektek/utility-belt/issues/34)) ([d91fbbd](https://github.com/sektek/utility-belt/commit/d91fbbdc8d15c809814d0b241419c1b03cf1eb44))

## [0.2.2](https://github.com/sektek/utility-belt/compare/v0.2.0...v0.2.2) (2026-03-21)

## [0.2.1](https://github.com/sektek/utility-belt/compare/v0.2.0...v0.2.1) (2026-03-21)

## 0.2.0 (2026-03-21)

### ⚠ BREAKING CHANGES

* move ProviderWrapper to DefaultProvider. Remove functional form (#10)
* Update default type parameters to void in provider interfaces (#9)
* Updated getComponent to accept options instead of a fallback value.

### Features

* add Command, Startable, Stoppable types ([#14](https://github.com/sektek/utility-belt/issues/14)) ([487fee1](https://github.com/sektek/utility-belt/commit/487fee10bcbe6b627509654a52b985ccc747789c))
* add mutator, optional provider, predicate, sync provider, and sync predicate types ([6db57d3](https://github.com/sektek/utility-belt/commit/6db57d348eccf8515b77475790fc867fc7807a72))
* add negate function and NegatedPredicate class for predicate negation ([30d47db](https://github.com/sektek/utility-belt/commit/30d47db1afb1eb27ce98088b6530b572fbc7b7d1))
* Add NullLogger and NullLoggerProvider implementations ([#20](https://github.com/sektek/utility-belt/issues/20)) ([90f7585](https://github.com/sektek/utility-belt/commit/90f758528c45a375aab0d76e3d3d4ac2af9fa358))
* add Repository type for data management with CRUD operations ([fe09d07](https://github.com/sektek/utility-belt/commit/fe09d07251a9b423185e0a747338bb3ba92f2ee4))
* Add reset method to SingletonProvider ([#21](https://github.com/sektek/utility-belt/issues/21)) ([71b6f6e](https://github.com/sektek/utility-belt/commit/71b6f6ec390d984c00a8c3846f8f880dd57faf3e))
* add sleep utility ([#27](https://github.com/sektek/utility-belt/issues/27)) ([3c56951](https://github.com/sektek/utility-belt/commit/3c5695173a248580b2754c504818a9ba5416070b))
* Add syntactic sugar for composite predicates ([#19](https://github.com/sektek/utility-belt/issues/19)) ([3365ad0](https://github.com/sektek/utility-belt/commit/3365ad086b60785d81778909e9c0423b126f0610))
* add TimeSensitiveOptionalProvider and TimeSensitiveProvider with timeout functionality ([8a76fd1](https://github.com/sektek/utility-belt/commit/8a76fd1b77ebba655598c2573e74dae3d2b3a37b))
* added initial component system ([f407ee6](https://github.com/sektek/utility-belt/commit/f407ee6f4ed2d29afeceb396ff02aef426bdd738))
* Adds iterable provider, collection and collector ([#8](https://github.com/sektek/utility-belt/issues/8)) ([4441311](https://github.com/sektek/utility-belt/commit/44413118b31034217fd28795526b56f3da05b322))
* Builder functions ([#1](https://github.com/sektek/utility-belt/issues/1)) ([92e992d](https://github.com/sektek/utility-belt/commit/92e992d0b4670f1cfe59102efe2bbc23e4e1f1d0))
* Enhance execution strategies with async iterable support and improved error handling ([#11](https://github.com/sektek/utility-belt/issues/11)) ([8b4da4c](https://github.com/sektek/utility-belt/commit/8b4da4cc76379efd2f6e3eca9fb034896adbfca2))
* enhance ProviderWrapper to support default value providers and improve error handling ([d645c75](https://github.com/sektek/utility-belt/commit/d645c75a4af0cdfb87f461d0471f6a3bc3559fb0))
* EventEmittingService ([#2](https://github.com/sektek/utility-belt/issues/2)) ([79a26bb](https://github.com/sektek/utility-belt/commit/79a26bb6138bead9b89f997a9dc134432696b4f8))
* Generic error handler type ([#15](https://github.com/sektek/utility-belt/issues/15)) ([fa2fea3](https://github.com/sektek/utility-belt/commit/fa2fea340a0a017cbfadd625e8bf77e81452f9e5))
* Generic execution strategies and store interface ([b39ae51](https://github.com/sektek/utility-belt/commit/b39ae51b0b9de0c4179856a1ebb18cefd0548d4a))
* HttpProviders ([#3](https://github.com/sektek/utility-belt/issues/3)) ([e85572d](https://github.com/sektek/utility-belt/commit/e85572d2ea9bdefeb422e9cfae1c0aab2da03d6c))
* implement composite predicates with AllPredicate, AnyPredicate, NonePredicate, and NegatedPredicate ([480f755](https://github.com/sektek/utility-belt/commit/480f7558167a8e93acecf49242540abfeea41c3e))
* implement HttpOperator with request handling and event emission ([d150c31](https://github.com/sektek/utility-belt/commit/d150c31d99968fb51a4dd6cab836b49467b6820f))
* implement ProcessingProvider for putting a provider through a processor prior to returning the value ([#13](https://github.com/sektek/utility-belt/issues/13)) ([0c447b2](https://github.com/sektek/utility-belt/commit/0c447b2a8224ea179de7ede31b5e02903fe01dce))
* implement ProviderWrapper and wrapOptionalProvider for optional provider handling ([e422835](https://github.com/sektek/utility-belt/commit/e422835dec5233911b32debf46152a43285c8445))
* Implement Queue class ([#22](https://github.com/sektek/utility-belt/issues/22)) ([c6ec77e](https://github.com/sektek/utility-belt/commit/c6ec77ef53189f0580e2fef4f53ee5c0306872bf))
* Implement take function for async and sync iterables with tests ([#24](https://github.com/sektek/utility-belt/issues/24)) ([f5ffeb8](https://github.com/sektek/utility-belt/commit/f5ffeb8b97f47c6546d0d31c6dccc6c3b1c2821d))
* improve performance for large queues and prevent concurrent iteration ([#26](https://github.com/sektek/utility-belt/issues/26)) ([18676a0](https://github.com/sektek/utility-belt/commit/18676a08c197089a78c630bb01e552b5b6c2ac20))
* make sleep cancellable ([#28](https://github.com/sektek/utility-belt/issues/28)) ([973f298](https://github.com/sektek/utility-belt/commit/973f298875189dc2d3cf7eefc6e819baf8661869))
* Refactor Builder and implement ObjectBuilder class ([#7](https://github.com/sektek/utility-belt/issues/7)) ([eecb284](https://github.com/sektek/utility-belt/commit/eecb284602aef91a9cda5308d1e1337445fc24dd))
* SingletonProvider ([#18](https://github.com/sektek/utility-belt/issues/18)) ([b3c99f6](https://github.com/sektek/utility-belt/commit/b3c99f67ab67531377c49abb0bafd7a7ac6b2b0c))
* Update CollectorFn type and implement ArrayCollection ([#23](https://github.com/sektek/utility-belt/issues/23)) ([1afdcf8](https://github.com/sektek/utility-belt/commit/1afdcf8c64cb789049c3896ea0cdaa2f000582ff))
* update ProviderFn and Provider interfaces to support argument types ([bb3d902](https://github.com/sektek/utility-belt/commit/bb3d902ce9bfe7495e23247bb70355a9e0d8af1e))
* Updated getComponent to accept options instead of a fallback value. ([bc36929](https://github.com/sektek/utility-belt/commit/bc36929f1061f7024c0575a305bbce46f78abf13))

### Bug Fixes

* Added missing InvalidComponentError ([82461ef](https://github.com/sektek/utility-belt/commit/82461ef2e77ff8ac5917bce1909365cf0d8a1099))
* Component should return never when T is never ([c16da68](https://github.com/sektek/utility-belt/commit/c16da68f50763538b69e8588c76ee88f3123f132))
* fallback for getComponent should be T not T | R ([47b63f4](https://github.com/sektek/utility-belt/commit/47b63f4799d89e25ea38606ebd91eebfd9976c55))
* get-component defaultProvider typing ([12b1c4c](https://github.com/sektek/utility-belt/commit/12b1c4c8c7bf03ade4255080f185b13f2275f9d5))
* **http:** import paths and add type annotations ([9ad8924](https://github.com/sektek/utility-belt/commit/9ad8924e71bf19121a8c02889dc3be52e71b0cb5))
* minor Execution Strategy Updates missed commits ([#12](https://github.com/sektek/utility-belt/issues/12)) ([f4415e2](https://github.com/sektek/utility-belt/commit/f4415e20af46645bced27bd3716021ef7ad0bff6))
* removed .npmrc ([56c4a92](https://github.com/sektek/utility-belt/commit/56c4a928f593cf92d7161a3d51a21997257e7316))
* Update default type parameters to void in provider interfaces ([#9](https://github.com/sektek/utility-belt/issues/9)) ([720a52d](https://github.com/sektek/utility-belt/commit/720a52df918b4f34f8a3ce52db76e0cceea705b0))
* update provider interfaces ([165916d](https://github.com/sektek/utility-belt/commit/165916d10db7f38af7fb88f9558a46392ceeac49))

### Miscellaneous Chores

* move ProviderWrapper to DefaultProvider. Remove functional form ([#10](https://github.com/sektek/utility-belt/issues/10)) ([f8bdf5b](https://github.com/sektek/utility-belt/commit/f8bdf5bf3d51c68b06cb273775e4183a7a003909))
