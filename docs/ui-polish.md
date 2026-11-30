# Product interface redesign

- Deep ink and warm paper themes, one navigation accent, semantic amber and green. Existing contrast tests cover shared tokens.
- Replace the floating pill-shaped header with a flat toolbar and visible selected workspace. Remove duplicate home start action.
- Split the overview into a contained globe viewport, a four-field mission strip, and six navigable workspace tiles. Keep the simulation and archive dates distinct.
- Rebuild cloud check surfaces as independent panels and separate the optical viewport, plan controls and timeline in Mission control.
- Preserve all actions, keyboard navigation, local storage, read-only cloud requests, and offline operation. No changes to the deployed AWS backend or cost profile.
- Browser regression checks assert workspace tiles, mission strip, and absence of the duplicate home action, plus existing desktop/tablet/phone flows. Physical-device and design feedback remain outstanding.
