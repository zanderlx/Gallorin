// User-supplied fixed colors, mapped to the game's nine palette regions.
const regions = ['Coat Top', 'Coat Bottom', 'Hair', 'Hoof', 'Nose', 'Sock', 'Keratin', 'Paint', 'Pattern'];
export const mutatedPalettes = [
  ['Solar', ['#FFDF44', '#FECC32', '#B72908', '#FFFFFF', '#FEECA0', '#FFFAC5', '#FFFFFF', '#FF9E30', '#FF4800']],
  ['Lunar', ['#9AC6E1', '#CCE0FF', '#E2F7FF', '#0B0E28', '#7693B4', '#303C61', '#FFFFFF', '#5860A3', '#7693B4']],
  ['Astral', ['#E0AAFE', '#E0AAFE', '#E0AAFE', '#C67DFF', '#EBC8FE', '#EBC8FE', '#CFB8FC', '#C67DFF', '#C67DFF']],
  ['Blood Moon', ['#1E040F', '#140002', '#0D0D0F', '#E00003', '#070707', '#070707', '#E00003', '#9F0016', '#9F0016']],
  ['Aurora', ['#0C103D', '#0C52B9', '#BAD2EA', '#9EF2FC', '#10617F', '#5DD3C7', '#13FFF3', '#101D49', '#13FFF3']],
  ['Prismatic', ['#FFEDF3', '#CFB8FC', '#CFB8FC', '#CCE1FF', '#FED6D6', '#9AC6E1', '#FFFFFF', '#CFB8FC', '#CFB8FC']],
  ['Heavenly', Array(9).fill('#FFFFFF')],
  ['Void', Array(9).fill('#000000')]
].map(([name, colors]) => ({
  id: `mutated-palette-${name.toLowerCase().replaceAll(' ', '-')}`,
  name,
  group: 'Mutated',
  natural: false,
  complete: true,
  description: `Fixed ${name} colors across all nine horse regions. Special-spawn rolls and mutation effects are not enabled by selecting this palette.`,
  colors: Object.fromEntries(regions.map((region, index) => [region, colors[index]]))
}));
