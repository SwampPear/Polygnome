interface IPathProps {
  fill: string
  x: number
  y: number
  dominantBaseline: 'middle'
}

export const ChatPath = (props: IPathProps) => {
  return <path 
    fill={props.fill}
    x={props.x}
    y={props.y}
    dominantBaseline={props.dominantBaseline}
    d="M2.678 11.894a1 1 0 0 1 .287.801 11 11 0 0 1-.398 2c1.395-.323 2.247-.697 2.634-.893a1 1 0 0 1 .71-.074A8 8 0 0 0 8 14c3.996 0 7-2.807 7-6s-3.004-6-7-6-7 2.808-7 6c0 1.468.617 2.83 1.678 3.894m-.493 3.905a22 22 0 0 1-.713.129c-.2.032-.352-.176-.273-.362a10 10 0 0 0 .244-.637l.003-.01c.248-.72.45-1.548.524-2.319C.743 11.37 0 9.76 0 8c0-3.866 3.582-7 8-7s8 3.134 8 7-3.582 7-8 7a9 9 0 0 1-2.347-.306c-.52.263-1.639.742-3.468 1.105"/>
}

interface IconProps {
  className?: string
}

export const SideMenuIcon = (props: IconProps) => {
  return (
    <svg viewBox="0 0 123 154" fill="none" className={props.className} xmlns="http://www.w3.org/2000/svg">
      <path d="M7 7H88.75C106.917 7 116 13.6667 116 27V127C116 140.333 106.917 147 88.75 147H7" stroke="currentColor" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M87.5 70H32.5C26.4248 70 24 73.134 24 77C24 80.866 26.4248 84 32.5 84H87.5C93.5752 84 96 80.866 96 77C96 73.134 93.5752 70 87.5 70Z" fill="currentColor"/>
      <path d="M87.5 34H32.5C26.4248 34 24 37.134 24 41C24 44.866 26.4248 48 32.5 48H87.5C93.5752 48 96 44.866 96 41C96 37.134 93.5752 34 87.5 34Z" fill="currentColor"/>
      <path d="M87.5 104H32.5C26.4248 104 24 107.134 24 111C24 114.866 26.4248 118 32.5 118H87.5C93.5752 118 96 114.866 96 111C96 107.134 93.5752 104 87.5 104Z" fill="currentColor"/>
    </svg>
  )
}

export const TaskIcon = (props: IconProps) => {
  return (
    <svg viewBox="0 0 134 154" fill="none" className={props.className} xmlns="http://www.w3.org/2000/svg">
      <path d="M56.75 41L77.0317 74L92.75 74" stroke="currentColor" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M57.5 44V102.5L38 120" stroke="currentColor" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="24" cy="130" r="17" stroke="currentColor" strokeWidth="14"/>
      <circle cx="57" cy="24" r="17" stroke="currentColor" strokeWidth="14"/>
      <path d="M110 57C119.389 57 127 64.6112 127 74C127 83.3888 119.389 91 110 91C100.611 91 93 83.3888 93 74C93 64.6112 100.611 57 110 57Z" stroke="currentColor" strokeWidth="14"/>
    </svg>
  )
}

export const ChatIcon = (props: IconProps) => {
  return (
    <svg viewBox="0 0 137 130" fill="none" className={props.className} xmlns="http://www.w3.org/2000/svg">
      <path d="M113.203 120.981C115.024 121.342 116.852 121.674 118.684 121.975C120.222 122.221 121.39 120.619 120.783 119.187C120.102 117.573 119.476 115.937 118.907 114.28L118.884 114.203C116.977 108.658 113.383 102.484 114.856 96.3426C116 91.5687 130 86.5687 130 60.9137C130 31.1379 102.463 7 68.5 7C34.5366 7 7 31.1379 7 60.9137C7 90.6894 34.5366 114.827 68.5 114.827C74.5915 114.841 80.6582 114.048 86.5426 112.471C90.5 111.409 99.1424 118.185 113.203 120.981Z" stroke="currentColor" strokeWidth="14"/>
    </svg>
  )
}

export const PaperPlaneIcon = (props: IconProps) => {
  return (
    <svg viewBox="0 0 146 147" fill="none" className={props.className} xmlns="http://www.w3.org/2000/svg">
      <path d="M50.6693 94.9546L126.169 19.4546M54.6465 90.8935L7.05786 60.0497C6.97284 59.9946 6.98526 59.8666 7.07928 59.8288L138.584 7.02772C138.686 6.98671 138.788 7.08818 138.746 7.19031L85.7185 139.229C85.6806 139.323 85.5518 139.335 85.4971 139.25L54.6839 90.9312C54.6743 90.9161 54.6615 90.9032 54.6465 90.8935Z" stroke="currentColor" strokeWidth="14"/>
    </svg>
  )
}

export const DownChevronIcon = (props: IconProps) => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={props.className} viewBox="0 0 16 16">
      <path fillRule="evenodd" d="M1.646 4.646a.5.5 0 0 1 .708 0L8 10.293l5.646-5.647a.5.5 0 0 1 .708.708l-6 6a.5.5 0 0 1-.708 0l-6-6a.5.5 0 0 1 0-.708"/>
    </svg>
  )
}