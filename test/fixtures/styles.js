// Plain style object fixture (valid JS; also used by the JS rule tests).
export const styles = {
  marginLeft: 8,
  paddingRight: '4px',
  borderTopLeftRadius: 6,
  textAlign: 'right',
  float: 'left',
  marginInlineStart: 2,
};

export function apply(el) {
  el.style.marginRight = '10px';
  el.style.left = '0px';
}
