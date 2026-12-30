import {writeFileSync} from 'node:fs'
import {die} from '../die.mjs'
for(let [file,mini] of [['C-04_1to1.svg',false],['C-04_comb.svg',true]])writeFileSync(new URL(file,import.meta.url),die(.15,3,mini))
