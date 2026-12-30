const sharp=require('sharp')
Promise.all([['toned',[.785,.71,.612]],['dark',[.622,.569,.49]]].map(([k,c])=>sharp('assets/diff.webp').linear(c,[0,0,0]).webp({quality:94}).toFile('assets/wood-'+k+'.webp')))
